import avatarItemsConfig from './avatarItems.json' with { type: 'json' };

export const AVATAR_CANVAS = avatarItemsConfig.canvas;
export const AVATAR_LAYER_ORDER = avatarItemsConfig.layerOrder;

export const SKIN_TONES = [
  { id: 'porcelain', label: 'Trắng hồng', value: '#FFE7D6', blush: '#FF9BAE' },
  { id: 'peach', label: 'Da sáng ấm', value: '#FBD5BC', blush: '#FF8DA1' },
  { id: 'warm', label: 'Vàng mật', value: '#F1C19B', blush: '#F48292' },
  { id: 'honey', label: 'Nâu sáng', value: '#DC9F74', blush: '#E57584' },
  { id: 'caramel', label: 'Nâu khỏe khoắn', value: '#B87B54', blush: '#D66977' }
];

export const HAIR_COLORS = [
  { id: 'cocoa', label: 'Nâu sô-cô-la', value: '#6A4433' },
  { id: 'espresso', label: 'Nâu đậm', value: '#3F2A22' },
  { id: 'midnight', label: 'Đen tuyền', value: '#262936' },
  { id: 'chestnut', label: 'Nâu hạt dẻ', value: '#8C5338' },
  { id: 'honey', label: 'Vàng mật ong', value: '#DFA243' },
  { id: 'coral', label: 'Cam đào', value: '#E8734A' },
  { id: 'berry', label: 'Hồng dâu', value: '#E46A9C' },
  { id: 'lavender', label: 'Tím oải hương', value: '#8E72D9' },
  { id: 'ocean', label: 'Xanh biển', value: '#3B8AD9' },
  { id: 'mint', label: 'Xanh bạc hà', value: '#3EB49A' }
];

export const EYE_STYLES = [
  { id: 'glossy', label: 'Tròn long lanh', iris: '#1E1A1D', highlight: '#FFFFFF' },
  { id: 'starry', label: 'Ánh sao lấp lánh', iris: '#2E3B6E', highlight: '#FFE873' },
  { id: 'brown-warm', label: 'Nâu hạt dẻ', iris: '#5C3724', highlight: '#FFFFFF' },
  { id: 'emerald', label: 'Xanh ngọc', iris: '#236B5E', highlight: '#FFFFFF' },
  { id: 'happy-arc', label: 'Mắt cười tít', iris: '#1E1A1D', highlight: '#FFFFFF' },
  { id: 'wink', label: 'Nháy mắt tinh nghịch', iris: '#1E1A1D', highlight: '#FFFFFF' }
];

export const EYEBROW_STYLES = [
  { id: 'classic', label: 'Cong dịu dàng' },
  { id: 'soft', label: 'Mảnh dễ thương' },
  { id: 'bold', label: 'Đậm năng động' },
  { id: 'cheerful', label: 'Nhướn vui vẻ' }
];

export const MOUTH_STYLES = [
  { id: 'happy-open', label: 'Cười tươi rạng rỡ' },
  { id: 'sweet-smile', label: 'Mỉm cười xinh' },
  { id: 'cat-smile', label: 'Miệng mèo :3' },
  { id: 'big-grin', label: 'Cười híp mắt' },
  { id: 'surprised', label: 'Tròn chữ O' }
];

// Danh mục độc lập theo từng lớp (Váy & Đầm chỉ hiện cho nữ).
export const WARDROBE_CATEGORIES = [
  { id: 'face', label: 'Khuôn mặt', shortLabel: 'Mặt', tint: '#E6FAEE', slot: 'skinTone', genders: ['boy', 'girl'] },
  { id: 'eyes', label: 'Kiểu mắt', shortLabel: 'Mắt', tint: '#E6F4FF', slot: 'eyeStyle', genders: ['boy', 'girl'] },
  { id: 'eyebrows', label: 'Lông mày', shortLabel: 'Mày', tint: '#FFE9EE', slot: 'eyebrowStyle', genders: ['boy', 'girl'] },
  { id: 'mouth', label: 'Kiểu miệng', shortLabel: 'Miệng', tint: '#E2F7F2', slot: 'mouthStyle', genders: ['boy', 'girl'] },
  { id: 'hair', label: 'Kiểu tóc', shortLabel: 'Tóc', tint: '#F2E9FF', slot: 'hairStyle', genders: ['boy', 'girl'] },
  { id: 'shirt', label: 'Áo', shortLabel: 'Áo', tint: '#FFF2CC', slot: 'shirt', genders: ['boy', 'girl'] },
  { id: 'jacket', label: 'Áo khoác', shortLabel: 'Khoác', tint: '#FFE7C2', slot: 'jacket', genders: ['boy', 'girl'] },
  { id: 'pants', label: 'Quần', shortLabel: 'Quần', tint: '#E4EEFF', slot: 'pants', genders: ['boy', 'girl'] },
  { id: 'skirt_dress', label: 'Váy & Đầm', shortLabel: 'Váy', tint: '#FFE6F4', slot: 'skirt_dress', genders: ['girl'] },
  { id: 'shoes', label: 'Giày', shortLabel: 'Giày', tint: '#E9F8E3', slot: 'shoes', genders: ['boy', 'girl'] },
  { id: 'glasses', label: 'Kính', shortLabel: 'Kính', tint: '#E4F7FA', slot: 'glasses', genders: ['boy', 'girl'] },
  { id: 'hat', label: 'Mũ', shortLabel: 'Mũ', tint: '#FFF0D6', slot: 'hat', genders: ['boy', 'girl'] },
  { id: 'backpack', label: 'Balo', shortLabel: 'Balo', tint: '#FDE8E8', slot: 'backpack', genders: ['boy', 'girl'] },
  { id: 'accessory', label: 'Phụ kiện', shortLabel: 'Phụ kiện', tint: '#F1EBFF', slot: 'accessory', genders: ['boy', 'girl'] }
];

export const SHOP_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'hair', label: 'Kiểu tóc' },
  { id: 'shirt', label: 'Áo' },
  { id: 'jacket', label: 'Áo khoác' },
  { id: 'pants', label: 'Quần' },
  { id: 'skirt_dress', label: 'Váy & Đầm' },
  { id: 'shoes', label: 'Giày' },
  { id: 'glasses', label: 'Kính' },
  { id: 'hat', label: 'Mũ' },
  { id: 'backpack', label: 'Balo' },
  { id: 'accessory', label: 'Phụ kiện' }
];

export const RARITY_META = {
  common: { label: 'Phổ thông', color: '#5E8B6E', bg: '#E8F7EE' },
  rare: { label: 'Hiếm', color: '#2874C8', bg: '#E6F2FF' },
  epic: { label: 'Siêu cấp', color: '#8446C9', bg: '#F2E8FF' },
  legendary: { label: 'Huyền thoại', color: '#C67608', bg: '#FFF3D6' }
};

export const STYLE_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'owned', label: 'Đã có' },
  { id: 'school', label: 'Học đường' },
  { id: 'sport', label: 'Thể thao' },
  { id: 'cute', label: 'Dễ thương' },
  { id: 'cool', label: 'Cá tính' },
  { id: 'event', label: 'Sự kiện' }
];

export const ITEM_SLOTS = [
  'hairStyle', 'shirt', 'jacket', 'pants', 'skirt', 'dress', 'shoes', 'glasses', 'hat', 'backpack', 'accessory'
];

export const CATALOG_ITEMS = avatarItemsConfig.items;
export const ITEM_BY_ID = Object.fromEntries(CATALOG_ITEMS.map((item) => [item.id, item]));
export const STARTER_OWNED_IDS = CATALOG_ITEMS.filter((item) => item.starterOwned).map((item) => item.id);

export function mergeCatalogItems(remoteItems = []) {
  if (!Array.isArray(remoteItems) || !remoteItems.length) return CATALOG_ITEMS;
  const byId = new Map(CATALOG_ITEMS.map((item) => [item.id, { ...item }]));
  for (const raw of remoteItems) {
    if (!raw?.id) continue;
    const base = byId.get(raw.id);
    if (base) {
      byId.set(raw.id, {
        ...base,
        name: raw.name || base.name,
        description: raw.description ?? base.description,
        price: Number.isFinite(Number(raw.price)) ? Number(raw.price) : base.price,
        rarity: raw.rarity || base.rarity,
        isActive: raw.is_active !== false,
        assetUrl: raw.asset_url || base.assetUrl || null
      });
    } else if (raw.is_active !== false) {
      byId.set(raw.id, {
        id: raw.id,
        code: raw.code || raw.id.toUpperCase(),
        name: raw.name || 'Trang phục mới',
        description: raw.description || '',
        category: raw.category || 'accessory',
        slot: raw.slot || (raw.category === 'hair' ? 'hairStyle' : raw.category || 'accessory'),
        gender: raw.gender || 'all',
        styleTag: raw.style_tag || 'event',
        price: Math.max(0, Number(raw.price) || 0),
        rarity: raw.rarity || 'rare',
        starterOwned: Number(raw.price) === 0,
        assetUrl: raw.asset_url || null,
        visual: raw.visual || null,
        isActive: true
      });
    }
  }
  return Array.from(byId.values()).filter((item) => item.isActive !== false);
}

export function isItemAllowedForGender(item, gender = 'boy') {
  if (!item) return false;
  const safeGender = gender === 'girl' ? 'girl' : 'boy';
  return item.gender === 'all' || item.gender === safeGender;
}

export function getCategoriesForGender(gender = 'boy') {
  const safeGender = gender === 'girl' ? 'girl' : 'boy';
  return WARDROBE_CATEGORIES.filter((cat) => !cat.genders || cat.genders.includes(safeGender));
}

export function getItemsByCategory(categoryId, gender = 'all', catalog = CATALOG_ITEMS) {
  return catalog.filter((item) => {
    if (item.isActive === false) return false;
    if (categoryId !== 'all' && item.category !== categoryId) return false;
    if (gender === 'all') return true;
    return isItemAllowedForGender(item, gender);
  });
}

// Đảm bảo ngoại hình luôn hợp lệ theo giới tính (nhân vật nam không bao giờ mặc váy/đầm/đồ nữ).
export function sanitizeAppearanceForGender(appearance, gender = 'boy', catalog = CATALOG_ITEMS) {
  const safeGender = gender === 'girl' ? 'girl' : 'boy';
  const map = catalog === CATALOG_ITEMS ? ITEM_BY_ID : Object.fromEntries(catalog.map((i) => [i.id, i]));
  const next = { ...(appearance || {}), gender: safeGender };
  delete next.outfit;

  for (const slot of ITEM_SLOTS) {
    const id = next[slot];
    if (!id) continue;
    const item = map[id];
    if (!item || !isItemAllowedForGender(item, safeGender)) {
      next[slot] = null;
    }
  }
  if (safeGender === 'boy') {
    next.skirt = null;
    next.dress = null;
  }
  if (!next.hairStyle) {
    next.hairStyle = safeGender === 'girl' ? 'girl-bob-wave' : 'boy-spiky';
  }
  if (!next.dress && !next.shirt) {
    next.shirt = 'shirt-school-white';
  }
  if (!next.dress && !next.pants && !next.skirt) {
    if (safeGender === 'girl') next.skirt = 'skirt-pleated-navy';
    else next.pants = 'pants-navy-shorts';
  }
  if (!next.shoes) {
    next.shoes = safeGender === 'girl' ? 'shoes-navy-school' : 'shoes-red-sneakers';
  }
  return next;
}

// Thay đổi từng bộ phận trang phục độc lập: chọn Áo chỉ đổi lớp Shirt, chọn Khoác chỉ đổi lớp Jacket, chọn Quần chỉ đổi lớp Pants...
export function applyAppearanceChange(currentAppearance, itemOrSlot, explicitValue) {
  const safeGender = currentAppearance?.gender === 'girl' ? 'girl' : 'boy';
  const next = { ...currentAppearance, gender: safeGender };

  if (typeof itemOrSlot === 'string') {
    next[itemOrSlot] = explicitValue;
    return next;
  }

  const item = itemOrSlot;
  if (!item || !isItemAllowedForGender(item, safeGender)) return next;

  if (item.slot === 'shirt') {
    next.dress = null;
    next.shirt = item.id;
    if (!next.pants && !next.skirt) {
      if (safeGender === 'girl') next.skirt = 'skirt-pleated-navy';
      else next.pants = 'pants-navy-shorts';
    }
    return next;
  }

  if (item.slot === 'pants') {
    next.dress = null;
    next.skirt = null;
    next.pants = item.id;
    if (!next.shirt) next.shirt = 'shirt-school-white';
    return next;
  }

  if (item.slot === 'skirt') {
    next.dress = null;
    next.pants = null;
    next.skirt = item.id;
    if (!next.shirt) next.shirt = 'shirt-school-white';
    return next;
  }

  if (item.slot === 'dress') {
    next.dress = item.id;
    return next;
  }

  // Các lớp khoác & phụ kiện mặc/tháo độc lập, tuyệt đối không làm mất lớp khác!
  if (['jacket', 'hat', 'glasses', 'backpack', 'accessory'].includes(item.slot)) {
    next[item.slot] = next[item.slot] === item.id ? null : item.id;
    return next;
  }

  // Tóc & giày
  next[item.slot] = item.id;
  return next;
}

export function isItemEquipped(appearance, item) {
  if (!appearance || !item) return false;
  if (item.slot === 'dress') return appearance.dress === item.id;
  if (item.slot === 'shirt') return !appearance.dress && appearance.shirt === item.id;
  if (item.slot === 'pants') return !appearance.dress && !appearance.skirt && appearance.pants === item.id;
  if (item.slot === 'skirt') return !appearance.dress && appearance.skirt === item.id;
  return appearance[item.slot] === item.id;
}

export function getUnownedEquippedItems(appearance, ownedIds = STARTER_OWNED_IDS, catalog = CATALOG_ITEMS) {
  if (!appearance) return [];
  const ownedSet = ownedIds instanceof Set ? ownedIds : new Set(ownedIds);
  const map = catalog === CATALOG_ITEMS ? ITEM_BY_ID : Object.fromEntries(catalog.map((i) => [i.id, i]));
  const activeSlots = ['hairStyle', 'jacket', 'shoes', 'glasses', 'hat', 'backpack', 'accessory'];
  if (appearance.dress) {
    activeSlots.push('dress');
  } else {
    activeSlots.push('shirt', 'pants', 'skirt');
  }

  const unowned = [];
  for (const slot of activeSlots) {
    const id = appearance[slot];
    if (!id || ownedSet.has(id)) continue;
    const item = map[id];
    if (item) unowned.push(item);
  }
  return unowned;
}

export function stripUnownedItems(draftAppearance, savedAppearance, ownedIds = STARTER_OWNED_IDS, catalog = CATALOG_ITEMS) {
  const ownedSet = ownedIds instanceof Set ? ownedIds : new Set(ownedIds);
  const safeGender = draftAppearance?.gender === 'girl' ? 'girl' : 'boy';
  const cleaned = { ...draftAppearance };
  const fallback = sanitizeAppearanceForGender(savedAppearance, safeGender, catalog);

  for (const slot of ITEM_SLOTS) {
    const id = cleaned[slot];
    if (id && !ownedSet.has(id)) {
      cleaned[slot] = fallback[slot] && ownedSet.has(fallback[slot]) ? fallback[slot] : null;
    }
  }
  return sanitizeAppearanceForGender(cleaned, safeGender, catalog);
}
