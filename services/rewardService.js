const fs = require('fs');
const path = require('path');

const ITEMS_JSON_PATH = path.join(__dirname, '..', 'src', 'features', 'avatar', 'avatarItems.json');
const AVATAR_ITEMS_CONFIG = JSON.parse(fs.readFileSync(ITEMS_JSON_PATH, 'utf8'));
const DEFAULT_CATALOG_ITEMS = AVATAR_ITEMS_CONFIG.items;
const DEFAULT_ITEM_MAP = Object.fromEntries(DEFAULT_CATALOG_ITEMS.map((item) => [item.id, item]));
const STARTER_OWNED_IDS = DEFAULT_CATALOG_ITEMS.filter((item) => item.starterOwned || item.price === 0).map((item) => item.id);

const ITEM_SLOTS = ['hairStyle', 'shirt', 'jacket', 'pants', 'skirt', 'dress', 'shoes', 'glasses', 'hat', 'backpack', 'accessory'];
const VALID_CATEGORIES = new Set(['hair', 'shirt', 'jacket', 'pants', 'skirt_dress', 'shoes', 'glasses', 'hat', 'backpack', 'accessory']);
const VALID_SLOTS = new Set(ITEM_SLOTS);
const VALID_GENDERS = new Set(['boy', 'girl', 'all']);
const VALID_RARITIES = new Set(['common', 'rare', 'epic', 'legendary']);

const DEFAULT_REWARD_RULES = [
  { rule_key: 'lesson_complete', label: 'Hoàn thành bài học', description: 'Thưởng khi hoàn thành bài học mới.', coins: 10, is_active: true },
  { rule_key: 'assignment_complete', label: 'Hoàn thành bài tập', description: 'Thưởng khi nộp bài tập giáo viên giao.', coins: 10, is_active: true },
  { rule_key: 'high_score', label: 'Đạt điểm cao bài kiểm tra', description: 'Thưởng thêm khi đạt từ 80% trở lên.', coins: 20, is_active: true },
  { rule_key: 'daily_goal', label: 'Hoàn thành mục tiêu hằng ngày', description: 'Thưởng khi học đủ mục tiêu trong ngày.', coins: 15, is_active: true },
  { rule_key: 'streak_7_days', label: 'Duy trì học liên tục 7 ngày', description: 'Thưởng lớn khi học 7 ngày liên tiếp.', coins: 50, is_active: true },
  { rule_key: 'weekly_challenge', label: 'Hoàn thành thử thách tuần', description: 'Thưởng khi hoàn thành ít nhất 3 hoạt động trong tuần.', coins: 30, is_active: true },
  { rule_key: 'daily_cap', label: 'Giới hạn thưởng tối đa/ngày', description: 'Số Learning Coins tối đa có thể nhận trong 1 ngày.', coins: 150, is_active: true }
];

const ACHIEVEMENT_DEFINITIONS = [
  {
    key: 'first_lesson',
    title: 'Bước chân đầu tiên',
    description: 'Hoàn thành bài học đầu tiên trên Learning Smart.',
    badge_icon: '📘',
    reward_coins: 10,
    check: (stats) => stats.completedLessons >= 1
  },
  {
    key: 'five_lessons',
    title: 'Ong chăm học giỏi',
    description: 'Hoàn thành ít nhất 5 bài học.',
    badge_icon: '🐝',
    reward_coins: 25,
    check: (stats) => stats.completedLessons >= 5
  },
  {
    key: 'high_scorer',
    title: 'Ngôi sao điểm cao',
    description: 'Đạt từ 80% trở lên trong bài tập hoặc luyện tập.',
    badge_icon: '⭐',
    reward_coins: 20,
    check: (stats) => stats.highScores >= 1
  },
  {
    key: 'streak_7',
    title: 'Chiến binh 7 ngày',
    description: 'Duy trì chuỗi học tập liên tục 7 ngày.',
    badge_icon: '🔥',
    reward_coins: 50,
    reward_item_id: 'hat-academy',
    check: (stats) => stats.streakDays >= 7
  },
  {
    key: 'weekly_challenger',
    title: 'Chinh phục tuần mới',
    description: 'Hoàn thành ít nhất 3 hoạt động học tập trong tuần.',
    badge_icon: '🏆',
    reward_coins: 30,
    check: (stats) => stats.weeklyActivities >= 3
  },
  {
    key: 'fashion_collector',
    title: 'Nhà tạo mẫu nhí',
    description: 'Sở hữu ít nhất 3 món trang phục mua từ Cửa hàng.',
    badge_icon: '🛍️',
    reward_coins: 20,
    check: (stats) => stats.purchasedCount >= 3
  }
];

function vietnamDateKey(date = new Date()) {
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function vietnamWeekKey(date = new Date()) {
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const day = shifted.getUTCDay() || 7;
  shifted.setUTCDate(shifted.getUTCDate() - (day - 1));
  return shifted.toISOString().slice(0, 10);
}

function buildIdempotencyKey(ruleKey, studentId, referenceId) {
  return `${String(ruleKey).trim()}:${String(studentId).trim()}:${String(referenceId).trim()}`;
}

function computeStreakDays(activityTimestamps = [], now = new Date()) {
  if (!Array.isArray(activityTimestamps) || !activityTimestamps.length) return 0;
  const daySet = new Set(
    activityTimestamps
      .map((ts) => new Date(ts))
      .filter((d) => !Number.isNaN(d.getTime()))
      .map((d) => vietnamDateKey(d))
  );
  if (!daySet.size) return 0;

  let cursor = new Date(now.getTime());
  if (!daySet.has(vietnamDateKey(cursor))) {
    cursor = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    if (!daySet.has(vietnamDateKey(cursor))) return 0;
  }

  let streak = 0;
  while (daySet.has(vietnamDateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  return streak;
}

// Xác thực ngoại hình nhân vật ở backend: kiểm tra giới tính & quyền sở hữu từng món đồ.
function validateAppearancePayload(appearance, gender, ownedIds, catalogItems = DEFAULT_CATALOG_ITEMS) {
  const safeGender = gender === 'girl' ? 'girl' : 'boy';
  if (!appearance || typeof appearance !== 'object') {
    return { error: 'Dữ liệu ngoại hình nhân vật không hợp lệ.' };
  }

  const catalogMap = Object.fromEntries(catalogItems.map((item) => [item.id, item]));
  const ownedSet = new Set([...STARTER_OWNED_IDS, ...(ownedIds || [])]);
  const unownedItems = [];

  for (const slot of ITEM_SLOTS) {
    const itemId = appearance[slot];
    if (!itemId) continue;
    const item = catalogMap[itemId] || DEFAULT_ITEM_MAP[itemId];
    if (!item) {
      return { error: `Vật phẩm "${itemId}" không tồn tại trong danh mục.` };
    }
    if (item.gender !== 'all' && item.gender !== safeGender) {
      return { error: `Vật phẩm "${item.name}" không phù hợp với nhân vật ${safeGender === 'boy' ? 'nam' : 'nữ'}.` };
    }
    if (safeGender === 'boy' && (slot === 'skirt' || slot === 'dress')) {
      return { error: 'Nhân vật nam không thể mặc váy hoặc đầm.' };
    }
    if (!ownedSet.has(itemId) && Number(item.price) > 0) {
      unownedItems.push({ id: item.id, name: item.name, price: Number(item.price) || 0 });
    }
  }

  if (unownedItems.length > 0) {
    return {
      error: 'Bạn chưa sở hữu một số vật phẩm đang chọn. Hãy mua tại Cửa hàng thời trang trước khi lưu.',
      code: 'UNOWNED_ITEMS',
      unownedItems
    };
  }

  const clean = {
    gender: safeGender,
    skinTone: typeof appearance.skinTone === 'string' ? appearance.skinTone.slice(0, 20) : '#FBD5BC',
    hairStyle: appearance.hairStyle || (safeGender === 'girl' ? 'girl-bob-wave' : 'boy-spiky'),
    hairColor: typeof appearance.hairColor === 'string' ? appearance.hairColor.slice(0, 20) : '#3F2A22',
    eyeStyle: typeof appearance.eyeStyle === 'string' ? appearance.eyeStyle.slice(0, 30) : 'glossy',
    eyebrowStyle: typeof appearance.eyebrowStyle === 'string' ? appearance.eyebrowStyle.slice(0, 30) : 'classic',
    mouthStyle: typeof appearance.mouthStyle === 'string' ? appearance.mouthStyle.slice(0, 30) : 'happy-open',
    shirt: appearance.shirt || 'shirt-school-white',
    jacket: appearance.jacket || null,
    pants: safeGender === 'boy' ? (appearance.pants || 'pants-navy-shorts') : (appearance.pants || null),
    skirt: safeGender === 'girl' ? (appearance.skirt || null) : null,
    dress: safeGender === 'girl' ? (appearance.dress || null) : null,
    shoes: appearance.shoes || (safeGender === 'girl' ? 'shoes-navy-school' : 'shoes-red-sneakers'),
    glasses: appearance.glasses || null,
    hat: appearance.hat || null,
    backpack: appearance.backpack || null,
    accessory: appearance.accessory || null
  };

  return { appearance: clean };
}

function validateCatalogItemInput(body = {}, isUpdate = false) {
  const id = typeof body.id === 'string' ? body.id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') : '';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const slot = typeof body.slot === 'string' ? body.slot.trim() : '';
  const gender = typeof body.gender === 'string' ? body.gender.trim() : 'all';
  const style_tag = typeof body.style_tag === 'string' && body.style_tag.trim() ? body.style_tag.trim().slice(0, 32) : 'event';
  const rarity = typeof body.rarity === 'string' ? body.rarity.trim() : 'rare';
  const price = Number(body.price);
  const asset_url = typeof body.asset_url === 'string' && body.asset_url.trim() ? body.asset_url.trim().slice(0, 500) : null;

  if (!isUpdate) {
    if (!id || id.length < 3) return { error: 'Mã vật phẩm (id) cần tối thiểu 3 ký tự chữ thường, số hoặc dấu gạch ngang.' };
    if (!name) return { error: 'Tên vật phẩm không được để trống.' };
    if (!VALID_CATEGORIES.has(category)) return { error: 'Danh mục vật phẩm không hợp lệ.' };
    if (!VALID_SLOTS.has(slot)) return { error: 'Vị trí lớp (slot) không hợp lệ.' };
  }
  if (category && !VALID_CATEGORIES.has(category)) return { error: 'Danh mục vật phẩm không hợp lệ.' };
  if (slot && !VALID_SLOTS.has(slot)) return { error: 'Vị trí lớp (slot) không hợp lệ.' };
  if (gender && !VALID_GENDERS.has(gender)) return { error: 'Đối tượng giới tính không hợp lệ.' };
  if (rarity && !VALID_RARITIES.has(rarity)) return { error: 'Độ hiếm vật phẩm không hợp lệ.' };
  if (body.price !== undefined && (!Number.isInteger(price) || price < 0 || price > 100000)) {
    return { error: 'Giá Learning Coins phải là số nguyên từ 0 đến 100.000.' };
  }

  return {
    item: {
      ...(id ? { id, code: (body.code || id).toUpperCase().replace(/[^A-Z0-9_]/g, '_') } : {}),
      ...(name ? { name } : {}),
      ...(body.description !== undefined ? { description } : {}),
      ...(category ? { category } : {}),
      ...(slot ? { slot } : {}),
      ...(body.gender !== undefined ? { gender } : {}),
      ...(body.style_tag !== undefined ? { style_tag } : {}),
      ...(body.rarity !== undefined ? { rarity } : {}),
      ...(body.price !== undefined ? { price } : {}),
      ...(body.asset_url !== undefined ? { asset_url } : {}),
      ...(body.is_active !== undefined ? { is_active: Boolean(body.is_active) } : {}),
      ...(body.visual && typeof body.visual === 'object' ? { visual: body.visual } : {})
    }
  };
}

function evaluateAchievements(stats, unlockedKeys = []) {
  const unlockedSet = new Set(unlockedKeys);
  return ACHIEVEMENT_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: unlockedSet.has(def.key) || def.check(stats),
    newlyUnlocked: !unlockedSet.has(def.key) && def.check(stats)
  }));
}

module.exports = {
  DEFAULT_CATALOG_ITEMS,
  DEFAULT_ITEM_MAP,
  STARTER_OWNED_IDS,
  DEFAULT_REWARD_RULES,
  ACHIEVEMENT_DEFINITIONS,
  ITEM_SLOTS,
  vietnamDateKey,
  vietnamWeekKey,
  buildIdempotencyKey,
  computeStreakDays,
  validateAppearancePayload,
  validateCatalogItemInput,
  evaluateAchievements
};
