const { getSupabaseClient } = require('./supabaseClient');
const { getSupabaseAdminClient } = require('./supabaseAdminClient');
const {
  DEFAULT_CATALOG_ITEMS,
  DEFAULT_REWARD_RULES,
  STARTER_OWNED_IDS,
  computeStreakDays,
  evaluateAchievements,
  vietnamDateKey,
  vietnamWeekKey
} = require('../services/rewardService');

const MISSING_CODES = new Set(['42P01', '42883', 'PGRST205', 'PGRST202']);

function isAvatarTableMissing(error) {
  return MISSING_CODES.has(error?.code)
    || /student_wallets|avatar_catalog|student_inventory|student_avatar|coin_transactions|reward_rules|student_achievements|award_learning_coins|purchase_avatar_item/i.test(error?.message || '');
}

function makeMissingTableError() {
  const error = new Error('Quản trị viên cần chạy migration supabase/059_avatar_companion_and_shop.sql để kích hoạt ví Learning Coins và Cửa hàng.');
  error.code = 'AVATAR_TABLES_MISSING';
  return error;
}

async function getStudentLearningStats(studentId, purchasedCount = 0, admin = getSupabaseAdminClient()) {
  const now = new Date();
  const weekStartKey = vietnamWeekKey(now);
  const todayKey = vietnamDateKey(now);
  const since30d = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000).toISOString();

  const [completionsRes, activitiesRes] = await Promise.all([
    admin.from('student_lesson_completions').select('lesson_id, completed_at').eq('student_id', studentId),
    admin.from('learning_activities').select('activity_type, duration_seconds, score, total, created_at').eq('student_id', studentId).gte('created_at', since30d)
  ]);

  const completions = completionsRes.error ? [] : (completionsRes.data || []);
  const activities = activitiesRes.error ? [] : (activitiesRes.data || []);

  const timestamps = [
    ...completions.map((c) => c.completed_at),
    ...activities.map((a) => a.created_at)
  ].filter(Boolean);

  let todaySeconds = 0;
  let todayActivityCount = 0;
  let weeklyActivities = 0;
  let highScores = 0;

  for (const act of activities) {
    const dt = new Date(act.created_at);
    if (Number.isNaN(dt.getTime())) continue;
    const dKey = vietnamDateKey(dt);
    const wKey = vietnamWeekKey(dt);
    if (dKey === todayKey) {
      todaySeconds += Number(act.duration_seconds) || 0;
      todayActivityCount += 1;
    }
    if (wKey === weekStartKey) {
      weeklyActivities += 1;
    }
    if ((act.activity_type === 'quiz_attempt' || act.activity_type === 'assignment_submit') && Number(act.total) > 0) {
      if ((Number(act.score) / Number(act.total)) >= 0.8) highScores += 1;
    }
  }

  return {
    completedLessons: completions.length,
    streakDays: computeStreakDays(timestamps, now),
    todaySeconds,
    todayActivityCount,
    weeklyActivities,
    highScores,
    purchasedCount,
    todayKey,
    weekStartKey
  };
}

async function awardCoins({ studentId, ruleKey, idempotencyKey, referenceId = null, description = '', metadata = {} }, admin = getSupabaseAdminClient()) {
  try {
    const { data, error } = await admin.rpc('award_learning_coins', {
      p_student_id: studentId,
      p_rule_key: ruleKey,
      p_idempotency_key: idempotencyKey,
      p_reference_id: referenceId,
      p_description: description,
      p_metadata: metadata
    });
    if (error) {
      if (isAvatarTableMissing(error)) return { awarded: false, coins_added: 0, new_balance: 0, reason: 'migration_pending' };
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return row || { awarded: false, coins_added: 0, new_balance: 0, reason: 'unknown' };
  } catch (error) {
    if (isAvatarTableMissing(error)) return { awarded: false, coins_added: 0, new_balance: 0, reason: 'migration_pending' };
    throw error;
  }
}

async function getStudentState(accessToken, studentId, profileGender = '') {
  const client = getSupabaseClient(accessToken);
  const admin = getSupabaseAdminClient();

  try {
    const [walletRes, avatarRes, invRes, catalogRes, rulesRes, txRes, achRes] = await Promise.all([
      client.from('student_wallets').select('balance, lifetime_earned, lifetime_spent, updated_at').eq('student_id', studentId).maybeSingle(),
      client.from('student_avatar').select('name, gender, appearance, saved_outfits, updated_at').eq('student_id', studentId).maybeSingle(),
      client.from('student_inventory').select('item_id, source, acquired_at').eq('student_id', studentId),
      client.from('avatar_catalog').select('id, code, name, description, category, slot, gender, style_tag, price, rarity, asset_url, visual, is_active').eq('is_active', true),
      client.from('reward_rules').select('rule_key, label, description, coins, is_active'),
      client.from('coin_transactions').select('id, amount, balance_after, tx_type, rule_key, reference_id, description, created_at').eq('student_id', studentId).order('created_at', { ascending: false }).limit(30),
      client.from('student_achievements').select('id, achievement_key, title, description, badge_icon, reward_coins, reward_item_id, unlocked_at').eq('student_id', studentId).order('unlocked_at', { ascending: false })
    ]);

    const firstError = [walletRes.error, avatarRes.error, invRes.error, catalogRes.error, rulesRes.error, txRes.error, achRes.error].find(Boolean);
    if (firstError) {
      if (isAvatarTableMissing(firstError)) {
        return {
          migrationReady: false,
          wallet: { balance: 0, lifetime_earned: 0, lifetime_spent: 0 },
          avatar: null,
          ownedItemIds: STARTER_OWNED_IDS,
          catalog: DEFAULT_CATALOG_ITEMS,
          rewardRules: DEFAULT_REWARD_RULES,
          transactions: [],
          achievements: [],
          stats: { completedLessons: 0, streakDays: 0, todaySeconds: 0, weeklyActivities: 0, highScores: 0 }
        };
      }
      throw firstError;
    }

    const catalog = (catalogRes.data && catalogRes.data.length) ? catalogRes.data : DEFAULT_CATALOG_ITEMS;
    const freeIds = catalog.filter((item) => Number(item.price) === 0).map((item) => item.id);
    const invRows = invRes.data || [];
    const ownedItemIds = [...new Set([...STARTER_OWNED_IDS, ...freeIds, ...invRows.map((r) => r.item_id)])];
    const purchasedCount = invRows.filter((r) => r.source === 'shop').length;

    const stats = await getStudentLearningStats(studentId, purchasedCount, admin);
    const existingAch = achRes.data || [];
    const evaluated = evaluateAchievements(stats, existingAch.map((a) => a.achievement_key));

    // Tự động ghi nhận thành tích mới đạt được và thưởng xu/vật phẩm (an toàn idempotent).
    for (const ach of evaluated.filter((a) => a.newlyUnlocked)) {
      const { error: insertAchErr } = await admin.from('student_achievements').insert({
        student_id: studentId,
        achievement_key: ach.key,
        title: ach.title,
        description: ach.description,
        badge_icon: ach.badge_icon,
        reward_coins: ach.reward_coins || 0,
        reward_item_id: ach.reward_item_id || null
      });
      if (!insertAchErr) {
        if (ach.reward_coins > 0) {
          await awardCoins({
            studentId,
            ruleKey: ach.key === 'streak_7' ? 'streak_7_days' : ach.key === 'weekly_challenger' ? 'weekly_challenge' : 'daily_goal',
            idempotencyKey: `achievement:${studentId}:${ach.key}`,
            referenceId: ach.key,
            description: `Mở khóa thành tích: ${ach.title}`
          }, admin);
        }
        if (ach.reward_item_id) {
          await admin.from('student_inventory').upsert(
            { student_id: studentId, item_id: ach.reward_item_id, source: 'achievement' },
            { onConflict: 'student_id,item_id' }
          );
          if (!ownedItemIds.includes(ach.reward_item_id)) ownedItemIds.push(ach.reward_item_id);
        }
      }
    }

    // Đọc lại ví nếu vừa mở khóa thành tích mới
    let wallet = walletRes.data || { balance: 0, lifetime_earned: 0, lifetime_spent: 0 };
    if (evaluated.some((a) => a.newlyUnlocked)) {
      const refreshedWallet = await client.from('student_wallets').select('balance, lifetime_earned, lifetime_spent, updated_at').eq('student_id', studentId).maybeSingle();
      if (refreshedWallet.data) wallet = refreshedWallet.data;
    }

    return {
      migrationReady: true,
      wallet,
      avatar: avatarRes.data || null,
      ownedItemIds,
      catalog,
      rewardRules: (rulesRes.data && rulesRes.data.length) ? rulesRes.data : DEFAULT_REWARD_RULES,
      transactions: txRes.data || [],
      achievements: evaluated.map((a) => ({
        key: a.key,
        title: a.title,
        description: a.description,
        badge_icon: a.badge_icon,
        reward_coins: a.reward_coins,
        reward_item_id: a.reward_item_id || null,
        unlocked: a.unlocked,
        unlocked_at: existingAch.find((row) => row.achievement_key === a.key)?.unlocked_at || (a.newlyUnlocked ? new Date().toISOString() : null)
      })),
      stats,
      profileGender
    };
  } catch (error) {
    if (isAvatarTableMissing(error)) {
      return {
        migrationReady: false,
        wallet: { balance: 0, lifetime_earned: 0, lifetime_spent: 0 },
        avatar: null,
        ownedItemIds: STARTER_OWNED_IDS,
        catalog: DEFAULT_CATALOG_ITEMS,
        rewardRules: DEFAULT_REWARD_RULES,
        transactions: [],
        achievements: [],
        stats: { completedLessons: 0, streakDays: 0, todaySeconds: 0, weeklyActivities: 0, highScores: 0 }
      };
    }
    throw error;
  }
}

async function saveStudentAvatar(accessToken, studentId, { name, gender, appearance, savedOutfits }) {
  const client = getSupabaseClient(accessToken);
  const { data, error } = await client
    .from('student_avatar')
    .upsert({
      student_id: studentId,
      name,
      gender,
      appearance,
      saved_outfits: savedOutfits,
      updated_at: new Date().toISOString()
    }, { onConflict: 'student_id' })
    .select('name, gender, appearance, saved_outfits, updated_at')
    .single();
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return data;
}

async function purchaseItem(accessToken, itemId) {
  const client = getSupabaseClient(accessToken);
  const { data, error } = await client.rpc('purchase_avatar_item', { p_item_id: itemId });
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return Array.isArray(data) ? data[0] : data;
}

async function listClassStudentRewards(accessToken, classId) {
  const client = getSupabaseClient(accessToken);
  const { data: members, error: memberErr } = await client
    .from('class_members')
    .select('student_id, joined_at, users!inner(id, full_name, email, gender)')
    .eq('class_id', classId);
  if (memberErr) throw memberErr;
  const studentIds = (members || []).map((m) => m.student_id);
  if (!studentIds.length) return [];

  const [walletsRes, achRes, avatarRes] = await Promise.all([
    client.from('student_wallets').select('student_id, balance, lifetime_earned, lifetime_spent').in('student_id', studentIds),
    client.from('student_achievements').select('student_id, achievement_key, title, badge_icon, unlocked_at').in('student_id', studentIds),
    client.from('student_avatar').select('student_id, name, gender').in('student_id', studentIds)
  ]);

  const missing = [walletsRes.error, achRes.error, avatarRes.error].find((e) => e && isAvatarTableMissing(e));
  if (missing) throw makeMissingTableError();

  const walletByStudent = Object.fromEntries((walletsRes.data || []).map((w) => [w.student_id, w]));
  const avatarByStudent = Object.fromEntries((avatarRes.data || []).map((a) => [a.student_id, a]));
  const achByStudent = {};
  for (const row of (achRes.data || [])) {
    if (!achByStudent[row.student_id]) achByStudent[row.student_id] = [];
    achByStudent[row.student_id].push(row);
  }

  return (members || []).map((m) => {
    const user = m.users || {};
    const wallet = walletByStudent[m.student_id] || { balance: 0, lifetime_earned: 0, lifetime_spent: 0 };
    const av = avatarByStudent[m.student_id] || null;
    const achievements = achByStudent[m.student_id] || [];
    return {
      student_id: m.student_id,
      full_name: user.full_name || 'Học sinh',
      email: user.email || '',
      avatar_name: av?.name || null,
      avatar_gender: av?.gender || null,
      balance: wallet.balance,
      lifetime_earned: wallet.lifetime_earned,
      lifetime_spent: wallet.lifetime_spent,
      achievement_count: achievements.length,
      achievements
    };
  }).sort((a, b) => b.lifetime_earned - a.lifetime_earned || a.full_name.localeCompare(b.full_name, 'vi'));
}

async function listStudentTransactionsForViewer(accessToken, studentId) {
  const client = getSupabaseClient(accessToken);
  const { data, error } = await client
    .from('coin_transactions')
    .select('id, amount, balance_after, tx_type, rule_key, reference_id, description, created_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return data || [];
}

async function getAdminOverview() {
  const admin = getSupabaseAdminClient();
  const [catalogRes, rulesRes, walletsRes] = await Promise.all([
    admin.from('avatar_catalog').select('*').order('category').order('price'),
    admin.from('reward_rules').select('*').order('rule_key'),
    admin.from('student_wallets').select('student_id, balance, lifetime_earned, lifetime_spent')
  ]);
  const firstErr = [catalogRes.error, rulesRes.error, walletsRes.error].find(Boolean);
  if (firstErr) {
    if (isAvatarTableMissing(firstErr)) throw makeMissingTableError();
    throw firstErr;
  }
  const wallets = walletsRes.data || [];
  return {
    catalog: catalogRes.data || [],
    rewardRules: rulesRes.data || [],
    summary: {
      totalCatalogItems: (catalogRes.data || []).length,
      activeCatalogItems: (catalogRes.data || []).filter((i) => i.is_active).length,
      totalWallets: wallets.length,
      totalCoinsCirculating: wallets.reduce((s, w) => s + (Number(w.balance) || 0), 0),
      totalCoinsEarned: wallets.reduce((s, w) => s + (Number(w.lifetime_earned) || 0), 0),
      totalCoinsSpent: wallets.reduce((s, w) => s + (Number(w.lifetime_spent) || 0), 0)
    }
  };
}

async function createCatalogItem(item) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin.from('avatar_catalog').insert(item).select('*').single();
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return data;
}

async function updateCatalogItem(itemId, updates) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('avatar_catalog')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', itemId)
    .select('*')
    .single();
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return data;
}

async function updateRewardRule(ruleKey, { coins, is_active }, adminUserId) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('reward_rules')
    .update({
      ...(coins !== undefined ? { coins } : {}),
      ...(is_active !== undefined ? { is_active: Boolean(is_active) } : {}),
      updated_by: adminUserId,
      updated_at: new Date().toISOString()
    })
    .eq('rule_key', ruleKey)
    .select('*')
    .single();
  if (error) {
    if (isAvatarTableMissing(error)) throw makeMissingTableError();
    throw error;
  }
  return data;
}

module.exports = {
  isAvatarTableMissing,
  getStudentLearningStats,
  awardCoins,
  getStudentState,
  saveStudentAvatar,
  purchaseItem,
  listClassStudentRewards,
  listStudentTransactionsForViewer,
  getAdminOverview,
  createCatalogItem,
  updateCatalogItem,
  updateRewardRule
};
