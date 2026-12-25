const avatarModel = require('../models/avatarModel');
const {
  buildIdempotencyKey,
  validateAppearancePayload,
  validateCatalogItemInput
} = require('../services/rewardService');
const { recordAdminAction } = require('../services/adminAudit');
const { publicErrorMessage } = require('../services/publicError');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function studentOnly(req, res, next) {
  if (req.profile?.role !== 'student') {
    return res.status(403).json({ error: 'Chức năng này chỉ dành cho học sinh.' });
  }
  return next();
}

function teacherOrAdmin(req, res, next) {
  if (!['teacher', 'admin'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Chỉ giáo viên hoặc quản trị viên mới có quyền xem điểm thưởng học sinh.' });
  }
  return next();
}

async function getMyState(req, res) {
  try {
    const state = await avatarModel.getStudentState(req.accessToken, req.user.id, req.profile?.gender);
    return res.json(state);
  } catch (error) {
    console.error('Could not load student avatar state:', error);
    return res.status(500).json({ error: 'Không thể tải dữ liệu nhân vật và ví Learning Coins.' });
  }
}

async function saveMyAppearance(req, res) {
  try {
    const state = await avatarModel.getStudentState(req.accessToken, req.user.id, req.profile?.gender);
    if (!state.migrationReady) {
      return res.status(503).json({ error: 'Quản trị viên cần chạy migration supabase/059_avatar_companion_and_shop.sql để lưu nhân vật lên máy chủ.' });
    }
    const gender = req.body?.gender === 'girl' ? 'girl' : 'boy';
    const name = typeof req.body?.name === 'string' && req.body.name.trim()
      ? req.body.name.trim().slice(0, 24)
      : (gender === 'girl' ? 'Bảo Ngọc' : 'Minh Khôi');

    const check = validateAppearancePayload(req.body?.appearance, gender, state.ownedItemIds, state.catalog);
    if (check.error) {
      return res.status(check.code === 'UNOWNED_ITEMS' ? 403 : 400).json({
        error: check.error,
        code: check.code || null,
        unownedItems: check.unownedItems || []
      });
    }

    const rawPresets = Array.isArray(req.body?.savedOutfits) ? req.body.savedOutfits.slice(0, 4) : [];
    const validPresets = [];
    for (let i = 0; i < rawPresets.length; i += 1) {
      const preset = rawPresets[i];
      if (!preset?.appearance) continue;
      const pGender = preset.appearance.gender === 'girl' ? 'girl' : 'boy';
      const pCheck = validateAppearancePayload(preset.appearance, pGender, state.ownedItemIds, state.catalog);
      if (!pCheck.error) {
        validPresets.push({
          id: String(preset.id || `preset-${i + 1}`).slice(0, 40),
          name: String(preset.name || `Bộ đồ ${i + 1}`).trim().slice(0, 20),
          appearance: pCheck.appearance
        });
      }
    }

    const saved = await avatarModel.saveStudentAvatar(req.accessToken, req.user.id, {
      name,
      gender,
      appearance: check.appearance,
      savedOutfits: validPresets
    });
    return res.json({ avatar: saved });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not save student avatar:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể lưu ngoại hình nhân vật.') });
  }
}

async function purchaseShopItem(req, res) {
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  if (!itemId || itemId.length > 64) {
    return res.status(400).json({ error: 'Mã vật phẩm không hợp lệ.' });
  }
  try {
    const result = await avatarModel.purchaseItem(req.accessToken, itemId);
    if (!result) return res.status(500).json({ error: 'Không thể xử lý giao dịch mua vật phẩm.' });

    if (!result.purchased) {
      if (result.reason === 'already_owned') {
        return res.status(409).json({ error: 'Bạn đã sở hữu vật phẩm này rồi, không bị trừ xu lần hai.', code: 'ALREADY_OWNED', balance: result.new_balance });
      }
      if (result.reason === 'insufficient_coins') {
        return res.status(400).json({
          error: `Chưa đủ Learning Coins! Vật phẩm giá ${result.price} xu nhưng bạn hiện có ${result.new_balance} xu.`,
          code: 'INSUFFICIENT_COINS',
          balance: result.new_balance,
          price: result.price
        });
      }
      return res.status(404).json({ error: 'Vật phẩm không tồn tại hoặc đã ngừng bán.', code: 'ITEM_NOT_FOUND' });
    }

    return res.status(201).json({
      purchased: true,
      itemId,
      price: result.price,
      balance: result.new_balance,
      message: 'Mua trang phục thành công!'
    });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not purchase avatar item:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể mua vật phẩm lúc này.') });
  }
}

// Học sinh nhận thưởng mục tiêu hằng ngày / thử thách tuần (xác minh hoàn toàn bằng dữ liệu học thật ở backend!).
async function claimLearningMilestone(req, res) {
  const milestone = typeof req.body?.milestone === 'string' ? req.body.milestone.trim() : '';
  if (!['daily_goal', 'weekly_challenge', 'streak_7_days'].includes(milestone)) {
    return res.status(400).json({ error: 'Mốc thưởng không hợp lệ.' });
  }
  try {
    const stats = await avatarModel.getStudentLearningStats(req.user.id);
    if (milestone === 'daily_goal') {
      // Yêu cầu có hoạt động học thực sự hôm nay (hoặc học đủ 15 phút / hoàn thành ít nhất 1 hoạt động học).
      if (stats.todayActivityCount < 1 && stats.todaySeconds < 300) {
        return res.status(400).json({ error: 'Con hãy học bài hoặc làm ít nhất 1 hoạt động hôm nay để nhận thưởng mục tiêu ngày nhé!' });
      }
      const reward = await avatarModel.awardCoins({
        studentId: req.user.id,
        ruleKey: 'daily_goal',
        idempotencyKey: buildIdempotencyKey('daily_goal', req.user.id, stats.todayKey),
        referenceId: stats.todayKey,
        description: `Hoàn thành mục tiêu học tập ngày ${stats.todayKey}`
      });
      return res.json({ reward });
    }

    if (milestone === 'weekly_challenge') {
      if (stats.weeklyActivities < 3) {
        return res.status(400).json({ error: `Cần hoàn thành ít nhất 3 hoạt động học trong tuần (hiện có ${stats.weeklyActivities}/3).` });
      }
      const reward = await avatarModel.awardCoins({
        studentId: req.user.id,
        ruleKey: 'weekly_challenge',
        idempotencyKey: buildIdempotencyKey('weekly_challenge', req.user.id, stats.weekStartKey),
        referenceId: stats.weekStartKey,
        description: `Hoàn thành thử thách tuần ${stats.weekStartKey}`
      });
      return res.json({ reward });
    }

    if (stats.streakDays < 7) {
      return res.status(400).json({ error: `Cần duy trì chuỗi học liên tục 7 ngày (hiện tại: ${stats.streakDays}/7 ngày).` });
    }
    const reward = await avatarModel.awardCoins({
      studentId: req.user.id,
      ruleKey: 'streak_7_days',
      idempotencyKey: buildIdempotencyKey('streak_7_days', req.user.id, stats.weekStartKey),
      referenceId: stats.weekStartKey,
      description: 'Thưởng duy trì chuỗi 7 ngày học liên tục!'
    });
    return res.json({ reward });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not claim learning milestone:', error);
    return res.status(500).json({ error: 'Không thể nhận thưởng mốc học tập lúc này.' });
  }
}

async function listMyTransactions(req, res) {
  try {
    const transactions = await avatarModel.listStudentTransactionsForViewer(req.accessToken, req.user.id);
    return res.json({ transactions });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not list coin transactions:', error);
    return res.status(500).json({ error: 'Không thể tải lịch sử giao dịch Learning Coins.' });
  }
}

// === GIÁO VIÊN: XEM ĐIỂM THƯỞNG, THÀNH TÍCH & LỊCH SỬ GIAO DỊCH HỌC SINH TRONG LỚP ===
async function listClassRewardsForTeacher(req, res) {
  const classId = req.params.classId;
  if (!UUID_PATTERN.test(classId || '')) {
    return res.status(400).json({ error: 'Mã lớp không hợp lệ.' });
  }
  try {
    const students = await avatarModel.listClassStudentRewards(req.accessToken, classId);
    return res.json({ students });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not load teacher class rewards:', error);
    return res.status(500).json({ error: 'Không thể tải điểm thưởng học sinh trong lớp.' });
  }
}

async function listStudentTransactionsForTeacher(req, res) {
  const studentId = req.params.studentId;
  if (!UUID_PATTERN.test(studentId || '')) {
    return res.status(400).json({ error: 'Mã học sinh không hợp lệ.' });
  }
  try {
    const transactions = await avatarModel.listStudentTransactionsForViewer(req.accessToken, studentId);
    return res.json({ transactions });
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not load student coin history for teacher:', error);
    return res.status(500).json({ error: 'Không thể tải lịch sử giao dịch của học sinh.' });
  }
}

// === QUẢN TRỊ VIÊN: QUẢN LÝ CỬA HÀNG & QUY TẮC THƯỞNG ===
async function getAdminOverview(req, res) {
  try {
    return res.json(await avatarModel.getAdminOverview());
  } catch (error) {
    if (error.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: error.message });
    console.error('Could not load admin avatar shop overview:', error);
    return res.status(500).json({ error: 'Không thể tải dữ liệu cửa hàng và quy tắc thưởng.' });
  }
}

async function createAdminCatalogItem(req, res) {
  const { item, error } = validateCatalogItemInput(req.body, false);
  if (error) return res.status(400).json({ error });
  try {
    const created = await avatarModel.createCatalogItem(item);
    await recordAdminAction(req, {
      action: 'avatar_shop.item_create',
      decision: 'allowed',
      target_type: 'avatar_catalog',
      target_id: created.id,
      details: { name: created.name, category: created.category, price: created.price }
    }).catch(() => {});
    return res.status(201).json({ item: created });
  } catch (err) {
    if (err.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: err.message });
    console.error('Could not create catalog item:', err);
    return res.status(400).json({ error: publicErrorMessage(err, 'Không thể thêm vật phẩm mới.') });
  }
}

async function updateAdminCatalogItem(req, res) {
  const itemId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!itemId) return res.status(400).json({ error: 'Thiếu mã vật phẩm.' });
  const { item, error } = validateCatalogItemInput(req.body, true);
  if (error) return res.status(400).json({ error });
  try {
    const updated = await avatarModel.updateCatalogItem(itemId, item);
    await recordAdminAction(req, {
      action: 'avatar_shop.item_update',
      decision: 'allowed',
      target_type: 'avatar_catalog',
      target_id: itemId,
      details: item
    }).catch(() => {});
    return res.json({ item: updated });
  } catch (err) {
    if (err.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: err.message });
    console.error('Could not update catalog item:', err);
    return res.status(400).json({ error: publicErrorMessage(err, 'Không thể cập nhật vật phẩm.') });
  }
}

async function updateAdminRewardRule(req, res) {
  const ruleKey = typeof req.params.ruleKey === 'string' ? req.params.ruleKey.trim() : '';
  if (!ruleKey) return res.status(400).json({ error: 'Thiếu mã quy tắc thưởng.' });
  const coins = req.body?.coins !== undefined ? Number(req.body.coins) : undefined;
  if (coins !== undefined && (!Number.isInteger(coins) || coins < 0 || coins > 10000)) {
    return res.status(400).json({ error: 'Số Learning Coins phải là số nguyên từ 0 đến 10.000.' });
  }
  try {
    const updated = await avatarModel.updateRewardRule(
      ruleKey,
      { coins, is_active: req.body?.is_active },
      req.user.id
    );
    await recordAdminAction(req, {
      action: 'reward_rules.update',
      decision: 'allowed',
      target_type: 'reward_rules',
      target_id: ruleKey,
      details: { coins: updated.coins, is_active: updated.is_active }
    }).catch(() => {});
    return res.json({ rule: updated });
  } catch (err) {
    if (err.code === 'AVATAR_TABLES_MISSING') return res.status(503).json({ error: err.message });
    console.error('Could not update reward rule:', err);
    return res.status(400).json({ error: publicErrorMessage(err, 'Không thể cập nhật quy tắc thưởng.') });
  }
}

module.exports = {
  studentOnly,
  teacherOrAdmin,
  getMyState,
  saveMyAppearance,
  purchaseShopItem,
  claimLearningMilestone,
  listMyTransactions,
  listClassRewardsForTeacher,
  listStudentTransactionsForTeacher,
  getAdminOverview,
  createAdminCatalogItem,
  updateAdminCatalogItem,
  updateAdminRewardRule
};
