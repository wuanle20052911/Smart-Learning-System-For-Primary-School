const test = require('node:test');
const assert = require('node:assert/strict');

const loadConfig = () => import('../src/features/avatar/avatarConfig.js');
const loadCatalog = () => import('../src/features/avatar/avatarCatalog.js');

test('1-2. tạo nhân vật học sinh nam/nữ và có đủ 9 hoạt ảnh 2D', async () => {
  const { AVATAR_GENDERS, AVATAR_ANIMATIONS, ANIMATION_BY_ID, createDefaultAvatarState } = await loadConfig();

  const boy = createDefaultAvatarState('boy');
  const girl = createDefaultAvatarState('girl', '  Bé Bông  ');
  assert.equal(boy.gender, 'boy');
  assert.equal(boy.appearance.shirt, 'shirt-school-white');
  assert.equal(boy.appearance.jacket, 'jacket-vest-yellow');
  assert.equal(boy.appearance.pants, 'pants-navy-shorts');
  assert.equal(boy.appearance.skirt, null);

  assert.equal(girl.gender, 'girl');
  assert.equal(girl.name, 'Bé Bông');
  assert.equal(girl.appearance.skirt, 'skirt-pleated-navy');

  const expected = ['idle', 'happy', 'excited', 'sad', 'thinking', 'wave', 'dance', 'level_up', 'dress_up'];
  assert.equal(AVATAR_ANIMATIONS.length, expected.length);
  for (const id of expected) assert.ok(ANIMATION_BY_ID[id]);
  assert.equal(ANIMATION_BY_ID.idle.loop, true);
  assert.equal(ANIMATION_BY_ID.wave.loop, false);
});

test('3-4. vùng chạm tương tác trả về hoạt ảnh, âm thanh và câu thoại ngẫu nhiên hợp lệ', async () => {
  const { TOUCH_ZONES, getTouchReaction, ANIMATION_BY_ID } = await loadConfig();
  for (const zoneId of Object.keys(TOUCH_ZONES)) {
    const reaction = getTouchReaction(zoneId, () => 0.4);
    assert.equal(reaction.zoneId, zoneId);
    assert.ok(ANIMATION_BY_ID[reaction.animation]);
    assert.ok(reaction.message.length > 0);
  }
});

test('5. hệ thống 2D modular thay từng lớp độc lập (Shirt, Jacket, Pants, Glasses, Hat, Hair) không làm mất lớp khác', async () => {
  const {
    AVATAR_CANVAS,
    AVATAR_LAYER_ORDER,
    ITEM_BY_ID,
    STARTER_OWNED_IDS,
    applyAppearanceChange,
    getCategoriesForGender,
    getUnownedEquippedItems,
    sanitizeAppearanceForGender,
    stripUnownedItems
  } = await loadCatalog();
  const { createDefaultAvatarState } = await loadConfig();

  assert.equal(AVATAR_CANVAS.width, 320);
  assert.equal(AVATAR_CANVAS.height, 400);
  assert.ok(AVATAR_LAYER_ORDER.some((l) => l.id === 'shirt'));
  assert.ok(AVATAR_LAYER_ORDER.some((l) => l.id === 'jacket'));

  // Nam không có tab Váy & Đầm và không thể mặc váy/đầm
  assert.equal(getCategoriesForGender('boy').some((c) => c.id === 'skirt_dress'), false);
  assert.equal(getCategoriesForGender('girl').some((c) => c.id === 'skirt_dress'), true);

  let boyApp = createDefaultAvatarState('boy').appearance;
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['skirt-pleated-navy']);
  assert.equal(boyApp.skirt, null);

  // Đổi Áo, thêm Áo khoác, đổi Quần, thêm Kính + Mũ + Balo + Phụ kiện: mọi lớp độc lập giữ nguyên!
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['shirt-yellow-polo']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['jacket-explorer-vest']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['pants-denim-long']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['glasses-round']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['hat-cap']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['backpack-yellow']);
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['acc-red-scarf']);

  assert.equal(boyApp.shirt, 'shirt-yellow-polo');
  assert.equal(boyApp.jacket, 'jacket-explorer-vest');
  assert.equal(boyApp.pants, 'pants-denim-long');
  assert.equal(boyApp.glasses, 'glasses-round');
  assert.equal(boyApp.hat, 'hat-cap');
  assert.equal(boyApp.backpack, 'backpack-yellow');
  assert.equal(boyApp.accessory, 'acc-red-scarf');

  // Tháo Áo khoác -> Áo sơ mi bên dưới vẫn còn nguyên!
  boyApp = applyAppearanceChange(boyApp, ITEM_BY_ID['jacket-explorer-vest']);
  assert.equal(boyApp.jacket, null);
  assert.equal(boyApp.shirt, 'shirt-yellow-polo');

  // Mặc thử đồ chưa mua (Blazer + Mũ học viện): nhận diện đúng và strip giữ nguyên đồ đã sở hữu
  const saved = { ...boyApp };
  let draft = applyAppearanceChange(boyApp, ITEM_BY_ID['jacket-royal-blazer']);
  draft = applyAppearanceChange(draft, ITEM_BY_ID['hat-academy']);
  const unowned = getUnownedEquippedItems(draft, STARTER_OWNED_IDS);
  assert.deepEqual(unowned.map((i) => i.id).sort(), ['hat-academy', 'jacket-royal-blazer']);

  const cleaned = stripUnownedItems(draft, saved, STARTER_OWNED_IDS);
  assert.equal(cleaned.shirt, 'shirt-yellow-polo');
  assert.equal(cleaned.pants, 'pants-denim-long');
  assert.equal(cleaned.jacket, null);
  assert.equal(cleaned.hat, 'hat-cap');
  assert.equal(getUnownedEquippedItems(cleaned, STARTER_OWNED_IDS).length, 0);

  // Sanitize gỡ sạch váy nếu dữ liệu cũ bị lẫn
  const sanitized = sanitizeAppearanceForGender({ ...boyApp, skirt: 'skirt-pleated-navy', dress: 'dress-emerald-bow' }, 'boy');
  assert.equal(sanitized.skirt, null);
  assert.equal(sanitized.dress, null);
});
