-- ============================================================================
-- MIGRATION 059: HỆ THỐNG NHÂN VẬT 2D MODULAR, LEARNING COINS, AVATAR SHOP & THÀNH TÍCH
-- ============================================================================

-- 1. Ví điểm thưởng Learning Coins của học sinh
create table if not exists public.student_wallets (
  student_id uuid primary key references public.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  lifetime_earned integer not null default 0 check (lifetime_earned >= 0),
  lifetime_spent integer not null default 0 check (lifetime_spent >= 0),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. Danh mục vật phẩm trong Cửa hàng Avatar Shop
create table if not exists public.avatar_catalog (
  id text primary key,
  code text not null unique,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 400),
  category text not null check (category in ('hair', 'shirt', 'jacket', 'pants', 'skirt_dress', 'shoes', 'glasses', 'hat', 'backpack', 'accessory')),
  slot text not null check (slot in ('hairStyle', 'shirt', 'jacket', 'pants', 'skirt', 'dress', 'shoes', 'glasses', 'hat', 'backpack', 'accessory')),
  gender text not null default 'all' check (gender in ('boy', 'girl', 'all')),
  style_tag text not null default 'school',
  price integer not null default 0 check (price >= 0 and price <= 100000),
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  asset_url text,
  visual jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists avatar_catalog_category_active_idx
  on public.avatar_catalog (category, is_active, gender);

-- 3. Kho đồ của học sinh (chống sở hữu/mua trùng bằng khóa chính kép)
create table if not exists public.student_inventory (
  student_id uuid not null references public.users(id) on delete cascade,
  item_id text not null references public.avatar_catalog(id) on delete cascade,
  source text not null default 'shop' check (source in ('starter', 'shop', 'achievement', 'admin')),
  acquired_at timestamptz not null default timezone('utc', now()),
  primary key (student_id, item_id)
);

create index if not exists student_inventory_student_idx
  on public.student_inventory (student_id, acquired_at desc);

-- 4. Ngoại hình nhân vật và các bộ trang phục đã lưu của học sinh
create table if not exists public.student_avatar (
  student_id uuid primary key references public.users(id) on delete cascade,
  name text not null default 'Minh Khôi' check (char_length(name) between 1 and 32),
  gender text not null default 'boy' check (gender in ('boy', 'girl')),
  appearance jsonb not null default '{}'::jsonb,
  saved_outfits jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. Quy tắc thưởng Learning Coins (cấu hình được bởi Quản trị viên)
create table if not exists public.reward_rules (
  rule_key text primary key,
  label text not null,
  description text not null default '',
  coins integer not null default 0 check (coins >= 0 and coins <= 10000),
  is_active boolean not null default true,
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. Lịch sử giao dịch Learning Coins (chống cộng/trừ trùng bằng idempotency_key UNIQUE)
create table if not exists public.coin_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  amount integer not null check (amount <> 0),
  balance_after integer not null check (balance_after >= 0),
  tx_type text not null check (tx_type in ('earn', 'spend', 'admin_adjust')),
  rule_key text,
  reference_id text,
  idempotency_key text unique,
  description text not null default '' check (char_length(description) <= 300),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists coin_transactions_student_time_idx
  on public.coin_transactions (student_id, created_at desc);

-- 7. Thành tích học tập & huy hiệu của học sinh
create table if not exists public.student_achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  achievement_key text not null,
  title text not null,
  description text not null default '',
  badge_icon text not null default '🏅',
  reward_coins integer not null default 0 check (reward_coins >= 0),
  reward_item_id text references public.avatar_catalog(id) on delete set null,
  unlocked_at timestamptz not null default timezone('utc', now()),
  unique (student_id, achievement_key)
);

create index if not exists student_achievements_student_idx
  on public.student_achievements (student_id, unlocked_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (BẢO MẬT CHẶT CHẼ THEO VAI TRÒ)
-- ============================================================================
alter table public.student_wallets enable row level security;
alter table public.avatar_catalog enable row level security;
alter table public.student_inventory enable row level security;
alter table public.student_avatar enable row level security;
alter table public.reward_rules enable row level security;
alter table public.coin_transactions enable row level security;
alter table public.student_achievements enable row level security;

-- Hàm kiểm tra giáo viên có phụ trách học sinh không
create or replace function public.is_teacher_of_student(target_student_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.student_id = target_student_id
      and (c.created_by = auth.uid() or c.assigned_teacher_id = auth.uid())
  );
$$;

create or replace function public.is_current_user_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

-- avatar_catalog: mọi tài khoản đăng nhập được xem món đang bật; chỉ admin chỉnh sửa
drop policy if exists "Authenticated view active catalog" on public.avatar_catalog;
create policy "Authenticated view active catalog" on public.avatar_catalog
  for select using (is_active = true or public.is_current_user_admin());

drop policy if exists "Admin manage catalog" on public.avatar_catalog;
create policy "Admin manage catalog" on public.avatar_catalog
  for all using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- reward_rules: mọi tài khoản đăng nhập được đọc quy tắc; chỉ admin chỉnh sửa
drop policy if exists "Authenticated view reward rules" on public.reward_rules;
create policy "Authenticated view reward rules" on public.reward_rules
  for select using (auth.uid() is not null);

drop policy if exists "Admin manage reward rules" on public.reward_rules;
create policy "Admin manage reward rules" on public.reward_rules
  for all using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- student_wallets: học sinh CHỈ được đọc ví của chính mình (KHÔNG được tự sửa số dư!)
drop policy if exists "Read own or class student wallet" on public.student_wallets;
create policy "Read own or class student wallet" on public.student_wallets
  for select using (
    student_id = auth.uid()
    or public.is_teacher_of_student(student_id)
    or public.is_current_user_admin()
  );

-- student_inventory: học sinh CHỈ được đọc kho đồ của chính mình (mua qua RPC an toàn)
drop policy if exists "Read own or class student inventory" on public.student_inventory;
create policy "Read own or class student inventory" on public.student_inventory
  for select using (
    student_id = auth.uid()
    or public.is_teacher_of_student(student_id)
    or public.is_current_user_admin()
  );

-- student_avatar: học sinh xem và cập nhật nhân vật của chính mình; giáo viên/admin được xem
drop policy if exists "Read own or class student avatar" on public.student_avatar;
create policy "Read own or class student avatar" on public.student_avatar
  for select using (
    student_id = auth.uid()
    or public.is_teacher_of_student(student_id)
    or public.is_current_user_admin()
  );

drop policy if exists "Student insert own avatar" on public.student_avatar;
create policy "Student insert own avatar" on public.student_avatar
  for insert with check (student_id = auth.uid());

drop policy if exists "Student update own avatar" on public.student_avatar;
create policy "Student update own avatar" on public.student_avatar
  for update using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- coin_transactions: học sinh chỉ xem giao dịch của mình; giáo viên xem lớp phụ trách; admin xem tất cả
drop policy if exists "Read own or class coin transactions" on public.coin_transactions;
create policy "Read own or class coin transactions" on public.coin_transactions
  for select using (
    student_id = auth.uid()
    or public.is_teacher_of_student(student_id)
    or public.is_current_user_admin()
  );

-- student_achievements: học sinh chỉ xem thành tích của mình; giáo viên xem lớp phụ trách; admin xem tất cả
drop policy if exists "Read own or class student achievements" on public.student_achievements;
create policy "Read own or class student achievements" on public.student_achievements
  for select using (
    student_id = auth.uid()
    or public.is_teacher_of_student(student_id)
    or public.is_current_user_admin()
  );

-- ============================================================================
-- RPC AN TOÀN: CỘNG LEARNING COINS (CHỐNG TRÙNG + GIỚI HẠN NGÀY) & MUA HÀNG NGUYÊN TỬ
-- ============================================================================

create or replace function public.award_learning_coins(
  p_student_id uuid,
  p_rule_key text,
  p_idempotency_key text,
  p_reference_id text default null,
  p_description text default '',
  p_metadata jsonb default '{}'::jsonb
)
returns table(
  awarded boolean,
  coins_added integer,
  new_balance integer,
  reason text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rule public.reward_rules%rowtype;
  v_daily_cap integer := 150;
  v_today_start timestamptz;
  v_earned_today integer := 0;
  v_coins_to_add integer := 0;
  v_new_balance integer := 0;
begin
  if p_student_id is null or p_idempotency_key is null or char_length(trim(p_idempotency_key)) = 0 then
    return query select false, 0, 0, 'invalid_input';
    return;
  end if;

  -- Chống nhận thưởng trùng lặp cho cùng một hoạt động
  if exists (select 1 from public.coin_transactions where idempotency_key = p_idempotency_key) then
    select coalesce(balance, 0) into v_new_balance from public.student_wallets where student_id = p_student_id;
    return query select false, 0, coalesce(v_new_balance, 0), 'already_awarded';
    return;
  end if;

  select * into v_rule from public.reward_rules where rule_key = p_rule_key and is_active = true;
  if not found or v_rule.coins <= 0 then
    select coalesce(balance, 0) into v_new_balance from public.student_wallets where student_id = p_student_id;
    return query select false, 0, coalesce(v_new_balance, 0), 'rule_disabled';
    return;
  end if;

  -- Tạo ví nếu chưa có và khóa dòng ví để chống race condition
  insert into public.student_wallets (student_id, balance, lifetime_earned, lifetime_spent)
  values (p_student_id, 0, 0, 0)
  on conflict (student_id) do nothing;

  perform 1 from public.student_wallets where student_id = p_student_id for update;

  -- Kiểm tra giới hạn điểm thưởng trong ngày (giờ Việt Nam UTC+7)
  select coalesce(coins, 150) into v_daily_cap
  from public.reward_rules
  where rule_key = 'daily_cap' and is_active = true;

  v_today_start := date_trunc('day', timezone('Asia/Ho_Chi_Minh', now())) at time zone 'Asia/Ho_Chi_Minh';

  select coalesce(sum(amount), 0)::integer into v_earned_today
  from public.coin_transactions
  where student_id = p_student_id
    and tx_type = 'earn'
    and created_at >= v_today_start;

  if v_daily_cap > 0 and v_earned_today >= v_daily_cap then
    select balance into v_new_balance from public.student_wallets where student_id = p_student_id;
    return query select false, 0, v_new_balance, 'daily_cap_reached';
    return;
  end if;

  v_coins_to_add := case
    when v_daily_cap > 0 then least(v_rule.coins, v_daily_cap - v_earned_today)
    else v_rule.coins
  end;

  if v_coins_to_add <= 0 then
    select balance into v_new_balance from public.student_wallets where student_id = p_student_id;
    return query select false, 0, v_new_balance, 'daily_cap_reached';
    return;
  end if;

  update public.student_wallets
  set balance = balance + v_coins_to_add,
      lifetime_earned = lifetime_earned + v_coins_to_add,
      updated_at = timezone('utc', now())
  where student_id = p_student_id
  returning balance into v_new_balance;

  insert into public.coin_transactions (
    student_id, amount, balance_after, tx_type, rule_key, reference_id, idempotency_key, description, metadata
  ) values (
    p_student_id,
    v_coins_to_add,
    v_new_balance,
    'earn',
    p_rule_key,
    p_reference_id,
    p_idempotency_key,
    coalesce(nullif(trim(p_description), ''), v_rule.label),
    coalesce(p_metadata, '{}'::jsonb)
  );

  return query select true, v_coins_to_add, v_new_balance, 'awarded';
end;
$$;

revoke all on function public.award_learning_coins(uuid, text, text, text, text, jsonb) from public, anon, authenticated;

-- RPC mua vật phẩm nguyên tử (chống trừ tiền 2 lần, chống mua khi không đủ xu)
create or replace function public.purchase_avatar_item(p_item_id text)
returns table(
  purchased boolean,
  new_balance integer,
  price integer,
  reason text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid := auth.uid();
  v_item public.avatar_catalog%rowtype;
  v_wallet public.student_wallets%rowtype;
  v_new_balance integer;
  v_idem text;
begin
  if v_student_id is null or not exists (
    select 1 from public.users where id = v_student_id and role = 'student'
  ) then
    raise exception 'Chỉ học sinh đã đăng nhập mới có thể mua vật phẩm.';
  end if;

  select * into v_item
  from public.avatar_catalog
  where id = p_item_id and is_active = true;

  if not found then
    return query select false, 0, 0, 'item_not_found';
    return;
  end if;

  insert into public.student_wallets (student_id, balance, lifetime_earned, lifetime_spent)
  values (v_student_id, 0, 0, 0)
  on conflict (student_id) do nothing;

  select * into v_wallet
  from public.student_wallets
  where student_id = v_student_id
  for update;

  if exists (
    select 1 from public.student_inventory
    where student_id = v_student_id and item_id = p_item_id
  ) then
    return query select false, v_wallet.balance, v_item.price, 'already_owned';
    return;
  end if;

  if v_wallet.balance < v_item.price then
    return query select false, v_wallet.balance, v_item.price, 'insufficient_coins';
    return;
  end if;

  v_new_balance := v_wallet.balance - v_item.price;

  if v_item.price > 0 then
    update public.student_wallets
    set balance = v_new_balance,
        lifetime_spent = lifetime_spent + v_item.price,
        updated_at = timezone('utc', now())
    where student_id = v_student_id;

    v_idem := 'purchase:' || v_student_id::text || ':' || p_item_id;
    insert into public.coin_transactions (
      student_id, amount, balance_after, tx_type, rule_key, reference_id, idempotency_key, description, metadata
    ) values (
      v_student_id,
      -v_item.price,
      v_new_balance,
      'spend',
      'shop_purchase',
      p_item_id,
      v_idem,
      'Mua vật phẩm: ' || v_item.name,
      jsonb_build_object('item_id', p_item_id, 'category', v_item.category, 'rarity', v_item.rarity)
    );
  end if;

  insert into public.student_inventory (student_id, item_id, source)
  values (v_student_id, p_item_id, 'shop')
  on conflict (student_id, item_id) do nothing;

  return query select true, v_new_balance, v_item.price, 'purchased';
end;
$$;

revoke all on function public.purchase_avatar_item(text) from public;
grant execute on function public.purchase_avatar_item(text) to authenticated;

-- ============================================================================
-- DỮ LIỆU MẶC ĐỊNH: QUY TẮC THƯỞNG & DANH MỤC CỬA HÀNG
-- ============================================================================
insert into public.reward_rules (rule_key, label, description, coins, is_active) values
  ('lesson_complete', 'Hoàn thành bài học', 'Thưởng Learning Coins khi học sinh hoàn thành một bài học mới.', 10, true),
  ('assignment_complete', 'Hoàn thành bài tập', 'Thưởng Learning Coins khi nộp bài tập giáo viên giao.', 10, true),
  ('high_score', 'Đạt điểm cao bài kiểm tra', 'Thưởng thêm khi đạt từ 80% điểm trở lên trong bài tập hoặc luyện tập.', 20, true),
  ('daily_goal', 'Hoàn thành mục tiêu hằng ngày', 'Thưởng khi học tập đạt mục tiêu 15 phút trong ngày.', 15, true),
  ('streak_7_days', 'Duy trì học liên tục 7 ngày', 'Thưởng lớn khi duy trì chuỗi 7 ngày học liên tiếp.', 50, true),
  ('weekly_challenge', 'Hoàn thành thử thách tuần', 'Thưởng khi hoàn thành ít nhất 3 hoạt động học trong tuần.', 30, true),
  ('daily_cap', 'Giới hạn thưởng tối đa/ngày', 'Tổng số Learning Coins tối đa học sinh có thể nhận trong 1 ngày.', 150, true)
on conflict (rule_key) do nothing;

insert into public.avatar_catalog (id, code, name, description, category, slot, gender, style_tag, price, rarity, is_active) values
  ('boy-spiky', 'HAIR_BOY_SPIKY', 'Tóc nhím năng động', 'Tóc ngắn gọn gàng có chỏm tóc tinh nghịch.', 'hair', 'hairStyle', 'boy', 'sport', 0, 'common', true),
  ('boy-sidepart', 'HAIR_SIDEPART', 'Tóc rẽ ngôi thư sinh', 'Kiểu tóc gọn gàng thông minh như lớp trưởng.', 'hair', 'hairStyle', 'boy', 'school', 0, 'common', true),
  ('boy-bowl', 'HAIR_BOWL', 'Tóc nấm đáng yêu', 'Kiểu tóc mái ngố cực kỳ ngộ nghĩnh.', 'hair', 'hairStyle', 'boy', 'cute', 0, 'common', true),
  ('boy-curly', 'HAIR_CURLY', 'Tóc xoăn bồng bềnh', 'Mái tóc xoăn phồng đáng yêu.', 'hair', 'hairStyle', 'boy', 'cool', 35, 'rare', true),
  ('girl-bob-wave', 'HAIR_BOB_WAVE', 'Tóc bob gợn sóng', 'Mái lệch gợn nhẹ cực dễ thương chuẩn học sinh tiểu học.', 'hair', 'hairStyle', 'girl', 'school', 0, 'common', true),
  ('girl-twintails', 'HAIR_TWINTAILS', 'Tóc hai bím nơ', 'Hai chùm tóc buộc nơ xinh xắn.', 'hair', 'hairStyle', 'girl', 'cute', 0, 'common', true),
  ('girl-long', 'HAIR_LONG', 'Tóc dài suôn mượt', 'Mái tóc dài óng ả nhẹ nhàng.', 'hair', 'hairStyle', 'girl', 'school', 0, 'common', true),
  ('girl-buns', 'HAIR_BUNS', 'Tóc búi Na Tra', 'Hai búi tóc tròn xinh trên đỉnh đầu.', 'hair', 'hairStyle', 'girl', 'event', 45, 'epic', true),
  ('shirt-school-white', 'SHIRT_SCHOOL_WHITE', 'Sơ mi trắng tiểu học', 'Áo sơ mi trắng cổ bẻ kèm cà vạt xanh gọn gàng.', 'shirt', 'shirt', 'all', 'school', 0, 'common', true),
  ('shirt-yellow-polo', 'SHIRT_YELLOW_POLO', 'Sơ mi vàng cà vạt xanh', 'Áo sơ mi vàng nắng tươi tắn cùng cà vạt xanh.', 'shirt', 'shirt', 'all', 'school', 0, 'common', true),
  ('shirt-sport-10', 'SHIRT_SPORT_10', 'Áo thể thao số 10', 'Áo thun thể thao xanh bạc hà in số 10 siêu khỏe khoắn.', 'shirt', 'shirt', 'all', 'sport', 0, 'common', true),
  ('shirt-stripe-sailor', 'SHIRT_STRIPE_SAILOR', 'Áo kẻ sọc thủy thủ', 'Áo thun dài tay kẻ sọc xanh trắng phong cách biển.', 'shirt', 'shirt', 'all', 'cute', 0, 'common', true),
  ('shirt-hoodie-mint', 'SHIRT_HOODIE_MINT', 'Áo hoodie xanh bạc hà', 'Áo hoodie mềm mại năng động cho ngày se lạnh.', 'shirt', 'shirt', 'all', 'sport', 0, 'common', true),
  ('shirt-pink-sailor', 'SHIRT_PINK_SAILOR', 'Áo thủy thủ hồng phấn', 'Áo cổ thủy thủ hồng ngọt ngào kèm nơ xinh.', 'shirt', 'shirt', 'girl', 'cute', 0, 'common', true),
  ('shirt-star-coral', 'SHIRT_STAR_CORAL', 'Áo thun ngôi sao cam', 'Áo thun cam san hô in ngôi sao vàng tỏa sáng.', 'shirt', 'shirt', 'all', 'sport', 30, 'rare', true),
  ('shirt-rainbow-magic', 'SHIRT_RAINBOW_MAGIC', 'Áo cầu vồng phép thuật', 'Áo tím dài tay in cầu vồng rực rỡ đầy sắc màu.', 'shirt', 'shirt', 'all', 'event', 55, 'epic', true),
  ('jacket-vest-yellow', 'JACKET_VEST_YELLOW', 'Áo gile len vàng', 'Áo gile vàng học đường khoác ngoài áo sơ mi cực chuẩn.', 'jacket', 'jacket', 'all', 'school', 0, 'common', true),
  ('jacket-explorer-vest', 'JACKET_EXPLORER_VEST', 'Gile nhà thám hiểm', 'Áo gile xanh rêu nhiều túi cho các chuyến khám phá.', 'jacket', 'jacket', 'all', 'sport', 0, 'rare', true),
  ('jacket-autumn-brown', 'JACKET_AUTUMN_BROWN', 'Áo khoác mùa thu nâu', 'Áo khoác nâu ấm áp lịch sự khoác ngoài mọi chiếc áo.', 'jacket', 'jacket', 'all', 'cool', 30, 'common', true),
  ('jacket-trench-beige', 'JACKET_TRENCH_BEIGE', 'Áo khoác thám tử kem', 'Áo khoác măng tô màu kem sang trọng.', 'jacket', 'jacket', 'all', 'cool', 50, 'rare', true),
  ('jacket-scientist-lab', 'JACKET_SCIENTIST_LAB', 'Áo blouse nhà khoa học', 'Áo khoác trắng phòng thí nghiệm cho nhà phát minh nhí.', 'jacket', 'jacket', 'all', 'school', 65, 'epic', true),
  ('jacket-royal-blazer', 'JACKET_ROYAL_BLAZER', 'Blazer học viện ngôi sao', 'Áo blazer xanh navy viền chỉ vàng và khuy vàng danh dự.', 'jacket', 'jacket', 'all', 'event', 85, 'legendary', true),
  ('pants-navy-shorts', 'PANTS_NAVY_SHORTS', 'Quần short xanh navy', 'Quần short đồng phục tiểu học gọn gàng kèm thắt lưng.', 'pants', 'pants', 'all', 'school', 0, 'common', true),
  ('pants-denim-long', 'PANTS_DENIM_LONG', 'Quần jean xanh năng động', 'Quần jean dài phối được với mọi kiểu áo và áo khoác.', 'pants', 'pants', 'all', 'cool', 0, 'common', true),
  ('pants-khaki-shorts', 'PANTS_KHAKI_SHORTS', 'Quần short kaki vàng', 'Quần kaki sáng màu cực hợp khi đi dã ngoại.', 'pants', 'pants', 'all', 'sport', 0, 'common', true),
  ('pants-mint-sport', 'PANTS_MINT_SPORT', 'Quần thể thao xanh bạc hà', 'Quần thể thao nhẹ mát đồng bộ với áo số 10.', 'pants', 'pants', 'all', 'sport', 0, 'common', true),
  ('pants-brown-classic', 'PANTS_BROWN_CLASSIC', 'Quần dài nâu hạt dẻ', 'Quần dài màu nâu cổ điển ấm áp.', 'pants', 'pants', 'all', 'cool', 25, 'common', true),
  ('pants-academy-plaid', 'PANTS_ACADEMY_PLAID', 'Quần học viện kẻ sọc', 'Quần dài màu than kẻ ca-rô sang trọng đồng bộ với Blazer.', 'pants', 'pants', 'all', 'event', 40, 'rare', true),
  ('skirt-pleated-navy', 'SKIRT_PLEATED_NAVY', 'Váy xếp ly xanh navy', 'Chân váy xếp ly đồng phục tiểu học xinh xắn.', 'skirt_dress', 'skirt', 'girl', 'school', 0, 'common', true),
  ('skirt-pink-plaid', 'SKIRT_PINK_PLAID', 'Váy kẻ hồng kẹo ngọt', 'Chân váy xếp ly màu hồng dễ thương.', 'skirt_dress', 'skirt', 'girl', 'cute', 0, 'common', true),
  ('skirt-mint-wave', 'SKIRT_MINT_WAVE', 'Váy xanh bạc hà', 'Chân váy màu xanh mát mắt thanh lịch.', 'skirt_dress', 'skirt', 'girl', 'cute', 30, 'rare', true),
  ('dress-emerald-bow', 'DRESS_EMERALD_BOW', 'Đầm xanh ngọc nơ đỏ', 'Chiếc đầm xanh ngọc cổ trắng thắt nơ đỏ duyên dáng.', 'skirt_dress', 'dress', 'girl', 'school', 0, 'rare', true),
  ('dress-princess-pink', 'DRESS_PRINCESS_PINK', 'Đầm công chúa hồng', 'Chiếc đầm hồng thắt nơ tím lung linh.', 'skirt_dress', 'dress', 'girl', 'cute', 45, 'rare', true),
  ('dress-sunflower', 'DRESS_SUNFLOWER', 'Đầm hoa hướng dương', 'Đầm vàng nắng rực rỡ đầy năng lượng.', 'skirt_dress', 'dress', 'girl', 'event', 60, 'epic', true),
  ('shoes-navy-school', 'SHOES_NAVY_SCHOOL', 'Giày xanh navy tiểu học', 'Đôi giày xanh navy gọn gàng, lịch sự.', 'shoes', 'shoes', 'all', 'school', 0, 'common', true),
  ('shoes-red-sneakers', 'SHOES_RED_SNEAKERS', 'Giày thể thao đỏ', 'Giày chạy bộ đỏ rực siêu năng động.', 'shoes', 'shoes', 'all', 'sport', 0, 'common', true),
  ('shoes-pink-maryjane', 'SHOES_PINK_MARYJANE', 'Giày hồng kẹo ngọt', 'Giày màu hồng pastel dịu dàng.', 'shoes', 'shoes', 'girl', 'cute', 0, 'common', true),
  ('shoes-blue-sport', 'SHOES_BLUE_SPORT', 'Giày tia chớp xanh', 'Giày thể thao xanh dương trắng siêu nhẹ.', 'shoes', 'shoes', 'all', 'sport', 25, 'rare', true),
  ('shoes-gold-boots', 'SHOES_GOLD_BOOTS', 'Ủng vàng ngôi sao', 'Đôi ủng vàng rực dành cho nhà vô địch.', 'shoes', 'shoes', 'all', 'event', 45, 'epic', true),
  ('glasses-round', 'GLASSES_ROUND', 'Kính tròn thông thái', 'Kính gọng tròn màu xanh đậm chuẩn học sinh giỏi.', 'glasses', 'glasses', 'all', 'school', 0, 'common', true),
  ('glasses-pink', 'GLASSES_PINK', 'Kính hồng đáng yêu', 'Kính gọng hồng nhẹ nhàng thời trang.', 'glasses', 'glasses', 'girl', 'cute', 0, 'common', true),
  ('glasses-cool', 'GLASSES_COOL', 'Kính râm ngôi sao', 'Kính râm thời trang siêu ngầu đi dã ngoại.', 'glasses', 'glasses', 'all', 'cool', 40, 'rare', true),
  ('glasses-gold', 'GLASSES_GOLD', 'Kính viền vàng học giả', 'Kính gọng vàng lấp lánh trí tuệ.', 'glasses', 'glasses', 'all', 'event', 50, 'epic', true),
  ('hat-cap', 'HAT_CAP', 'Mũ lưỡi trai năng động', 'Mũ lưỡi trai xanh cam cực khỏe khoắn.', 'hat', 'hat', 'all', 'sport', 0, 'common', true),
  ('hat-academy', 'HAT_ACADEMY', 'Mũ học viện ngôi sao', 'Mũ sĩ quan học viện xanh navy viền vàng cực bảnh.', 'hat', 'hat', 'all', 'event', 45, 'epic', true),
  ('hat-bunny', 'HAT_BUNNY', 'Băng đô tai thỏ', 'Tai thỏ trắng hồng siêu dễ thương.', 'hat', 'hat', 'girl', 'cute', 0, 'rare', true),
  ('hat-beret', 'HAT_BERET', 'Mũ nồi họa sĩ đỏ', 'Mũ nồi đỏ dành cho các bạn yêu mỹ thuật.', 'hat', 'hat', 'all', 'cool', 35, 'rare', true),
  ('hat-grad', 'HAT_GRAD', 'Mũ cử nhân thông thái', 'Mũ tốt nghiệp kèm tua rua vàng danh dự.', 'hat', 'hat', 'all', 'school', 60, 'epic', true),
  ('hat-crown', 'HAT_CROWN', 'Vương miện trạng nguyên', 'Vương miện vàng đính đá quý lấp lánh.', 'hat', 'hat', 'all', 'event', 90, 'legendary', true),
  ('backpack-yellow', 'BACKPACK_YELLOW', 'Balo vàng hướng dương', 'Chiếc balo tiểu học màu vàng tươi.', 'backpack', 'backpack', 'all', 'school', 0, 'common', true),
  ('backpack-mint', 'BACKPACK_MINT', 'Balo xanh bạc hà', 'Balo xanh dịu nhẹ, gọn gàng.', 'backpack', 'backpack', 'all', 'cute', 0, 'common', true),
  ('backpack-bunny', 'BACKPACK_BUNNY', 'Balo thỏ hồng', 'Balo màu hồng pastel siêu ngọt.', 'backpack', 'backpack', 'girl', 'cute', 35, 'rare', true),
  ('backpack-rocket', 'BACKPACK_ROCKET', 'Balo tên lửa vũ trụ', 'Balo xanh dương đỏ dành cho nhà du hành nhí.', 'backpack', 'backpack', 'all', 'cool', 50, 'epic', true),
  ('acc-red-scarf', 'ACC_RED_SCARF', 'Khăn quàng đỏ Đội viên', 'Khăn quàng đỏ thắm tự hào của học sinh tiểu học.', 'accessory', 'accessory', 'all', 'school', 0, 'common', true),
  ('acc-star-clip', 'ACC_STAR_CLIP', 'Kẹp tóc ngôi sao vàng', 'Chiếc kẹp ngôi sao nhỏ xinh cài trên mái tóc.', 'accessory', 'accessory', 'girl', 'cute', 0, 'common', true),
  ('acc-bow-pink', 'ACC_BOW_PINK', 'Nơ bướm hồng xinh', 'Chiếc nơ hồng nổi bật trên tóc.', 'accessory', 'accessory', 'girl', 'cute', 25, 'common', true),
  ('acc-magic-wand', 'ACC_MAGIC_WAND', 'Đũa phép ngôi sao', 'Đũa phép lấp lánh cổ vũ bạn giải toán siêu nhanh!', 'accessory', 'accessory', 'all', 'event', 55, 'epic', true),
  ('acc-medal-gold', 'ACC_MEDAL_GOLD', 'Huy chương học giỏi', 'Huy chương vàng danh giá đeo trước ngực.', 'accessory', 'accessory', 'all', 'event', 70, 'legendary', true)
on conflict (id) do nothing;
