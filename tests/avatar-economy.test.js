const test = require('node:test');
const assert = require('node:assert/strict');
const rewardService = require('../services/rewardService');
const avatarModel = require('../models/avatarModel');
const avatarController = require('../controllers/avatarController');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
  return res;
}

test('rewardService tạo idempotency key duy nhất, tính chuỗi ngày và mở khóa thành tích chuẩn', () => {
  const k1 = rewardService.buildIdempotencyKey('lesson_complete', 'stu-1', 'lesson-a');
  const k2 = rewardService.buildIdempotencyKey('lesson_complete', 'stu-1', 'lesson-a');
  const k3 = rewardService.buildIdempotencyKey('lesson_complete', 'stu-1', 'lesson-b');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);

  const now = new Date('2026-12-25T05:00:00Z');
  const sevenDays = Array.from({ length: 7 }, (_, i) => new Date(now.getTime() - i * 86400000).toISOString());
  assert.equal(rewardService.computeStreakDays(sevenDays, now), 7);

  const evaluated = rewardService.evaluateAchievements(
    { completedLessons: 5, highScores: 2, streakDays: 7, weeklyActivities: 4, purchasedCount: 3 },
    ['first_lesson']
  );
  const byKey = Object.fromEntries(evaluated.map((a) => [a.key, a]));
  assert.equal(byKey.first_lesson.unlocked, true);
  assert.equal(byKey.first_lesson.newlyUnlocked, false);
  assert.equal(byKey.streak_7.newlyUnlocked, true);
  assert.equal(byKey.streak_7.reward_item_id, 'hat-academy');
  assert.equal(byKey.fashion_collector.newlyUnlocked, true);
});

test('validateAppearancePayload chặn đồ chưa sở hữu và chặn nhân vật nam mặc đồ nữ', () => {
  const unownedCheck = rewardService.validateAppearancePayload(
    { gender: 'boy', shirt: 'shirt-school-white', jacket: 'jacket-royal-blazer', pants: 'pants-navy-shorts', shoes: 'shoes-red-sneakers' },
    'boy',
    rewardService.STARTER_OWNED_IDS
  );
  assert.equal(unownedCheck.code, 'UNOWNED_ITEMS');
  assert.equal(unownedCheck.unownedItems[0].id, 'jacket-royal-blazer');

  const genderCheck = rewardService.validateAppearancePayload(
    { gender: 'boy', shirt: 'shirt-school-white', skirt: 'skirt-pleated-navy', shoes: 'shoes-red-sneakers' },
    'boy',
    rewardService.STARTER_OWNED_IDS
  );
  assert.match(genderCheck.error, /không phù hợp|không thể mặc váy/);

  const validCheck = rewardService.validateAppearancePayload(
    { gender: 'boy', shirt: 'shirt-yellow-polo', jacket: 'jacket-royal-blazer', pants: 'pants-navy-shorts', shoes: 'shoes-red-sneakers', glasses: 'glasses-round' },
    'boy',
    [...rewardService.STARTER_OWNED_IDS, 'jacket-royal-blazer']
  );
  assert.equal(validCheck.error, undefined);
  assert.equal(validCheck.appearance.jacket, 'jacket-royal-blazer');
  assert.equal(validCheck.appearance.shirt, 'shirt-yellow-polo');
});

test('mua vật phẩm: thành công khi đủ xu, từ chối khi thiếu xu và chống mua trùng 2 lần', async () => {
  const originalPurchase = avatarModel.purchaseItem;
  try {
    // 1. Đủ xu -> 201
    avatarModel.purchaseItem = async () => ({ purchased: true, new_balance: 15, price: 85, reason: 'purchased' });
    let res = mockRes();
    await avatarController.purchaseShopItem({ accessToken: 'tok', body: { itemId: 'jacket-royal-blazer' } }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.purchased, true);
    assert.equal(res.body.balance, 15);

    // 2. Thiếu xu -> 400 INSUFFICIENT_COINS
    avatarModel.purchaseItem = async () => ({ purchased: false, new_balance: 15, price: 90, reason: 'insufficient_coins' });
    res = mockRes();
    await avatarController.purchaseShopItem({ accessToken: 'tok', body: { itemId: 'hat-crown' } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.code, 'INSUFFICIENT_COINS');

    // 3. Đã sở hữu -> 409 ALREADY_OWNED (không trừ xu 2 lần)
    avatarModel.purchaseItem = async () => ({ purchased: false, new_balance: 15, price: 85, reason: 'already_owned' });
    res = mockRes();
    await avatarController.purchaseShopItem({ accessToken: 'tok', body: { itemId: 'jacket-royal-blazer' } }, res);
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.code, 'ALREADY_OWNED');
  } finally {
    avatarModel.purchaseItem = originalPurchase;
  }
});

test('phân quyền chặt chẽ: học sinh không gọi được route giáo viên; giáo viên không mua đồ như học sinh', () => {
  const res1 = mockRes();
  let nextCalled = false;
  avatarController.teacherOrAdmin({ profile: { role: 'student' } }, res1, () => { nextCalled = true; });
  assert.equal(res1.statusCode, 403);
  assert.equal(nextCalled, false);

  const res2 = mockRes();
  avatarController.studentOnly({ profile: { role: 'teacher' } }, res2, () => { nextCalled = true; });
  assert.equal(res2.statusCode, 403);
  assert.equal(nextCalled, false);

  const res3 = mockRes();
  avatarController.teacherOrAdmin({ profile: { role: 'teacher' } }, res3, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('validateCatalogItemInput kiểm tra dữ liệu đầu vào khi quản trị viên thêm vật phẩm', () => {
  assert.match(rewardService.validateCatalogItemInput({ id: 'a', name: '' }, false).error, /Mã vật phẩm/);
  assert.match(rewardService.validateCatalogItemInput({ id: 'hat-new', name: 'Mũ mới', category: 'invalid', slot: 'hat', price: 10 }, false).error, /Danh mục/);
  assert.match(rewardService.validateCatalogItemInput({ id: 'hat-new', name: 'Mũ mới', category: 'hat', slot: 'hat', price: -5 }, false).error, /Learning Coins/);

  const valid = rewardService.validateCatalogItemInput({
    id: 'hat-astronaut',
    name: 'Mũ phi hành gia',
    description: 'Khám phá vũ trụ toán học',
    category: 'hat',
    slot: 'hat',
    gender: 'all',
    price: 60,
    rarity: 'epic',
    asset_url: '/public/img/avatar/hat-astronaut.png'
  }, false);
  assert.equal(valid.error, undefined);
  assert.equal(valid.item.code, 'HAT_ASTRONAUT');
  assert.equal(valid.item.price, 60);
});
