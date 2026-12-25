// Cấu hình nhân vật Chibi tương tác (phong cách My Talking Tom dành cho học sinh tiểu học).
// Kiến trúc sẵn sàng cho Giai đoạn 2 (tủ đồ nhiều lớp), Giai đoạn 3 (cửa hàng) và Giai đoạn 4 (Supabase).

export const AVATAR_GENDERS = {
  boy: {
    id: 'boy',
    label: 'Học sinh nam',
    defaultName: 'Minh Khôi',
    tagline: 'Năng động, thích khám phá Toán học!',
    defaultAppearance: {
      gender: 'boy',
      skinTone: '#FBD5BC',
      hairStyle: 'boy-spiky',
      hairColor: '#3F2A22',
      eyeStyle: 'glossy',
      eyebrowStyle: 'bold',
      mouthStyle: 'happy-open',
      shirt: 'shirt-school-white',
      jacket: 'jacket-vest-yellow',
      pants: 'pants-navy-shorts',
      skirt: null,
      dress: null,
      shoes: 'shoes-red-sneakers',
      hat: null,
      glasses: null,
      backpack: null,
      accessory: null
    }
  },
  girl: {
    id: 'girl',
    label: 'Học sinh nữ',
    defaultName: 'Bảo Ngọc',
    tagline: 'Dễ thương, chăm chỉ và sáng tạo!',
    defaultAppearance: {
      gender: 'girl',
      skinTone: '#FFE7D6',
      hairStyle: 'girl-bob-wave',
      hairColor: '#6A4433',
      eyeStyle: 'glossy',
      eyebrowStyle: 'classic',
      mouthStyle: 'happy-open',
      shirt: 'shirt-school-white',
      jacket: 'jacket-vest-yellow',
      pants: null,
      skirt: 'skirt-pleated-navy',
      dress: null,
      shoes: 'shoes-navy-school',
      hat: null,
      glasses: null,
      backpack: null,
      accessory: null
    }
  }
};

export const AVATAR_ANIMATIONS = [
  {
    id: 'idle',
    label: 'Đứng chờ',
    icon: 'happy',
    durationMs: 0,
    loop: true,
    tone: 'sky',
    lines: ['Tớ sẵn sàng học cùng bạn rồi!', 'Hôm nay mình chinh phục bài nào đây?']
  },
  {
    id: 'happy',
    label: 'Vui vẻ',
    icon: 'happy',
    durationMs: 2400,
    loop: false,
    tone: 'sun',
    lines: ['Hihi, vui quá đi mất!', 'Bạn giỏi lắm luôn đó!', 'Ở bên bạn học thật là thích!']
  },
  {
    id: 'excited',
    label: 'Phấn khích',
    icon: 'excellent',
    durationMs: 2600,
    loop: false,
    tone: 'coral',
    lines: ['Yeah! Tuyệt vời ông mặt trời!', 'Nhảy lên ăn mừng phần thưởng thôi!', 'Quá đỉnh luôn bạn ơi!']
  },
  {
    id: 'sad',
    label: 'Buồn nhẹ',
    icon: 'sad',
    durationMs: 2800,
    loop: false,
    tone: 'lavender',
    lines: ['Không sao đâu, mình thử lại nhé!', 'Đừng buồn nhé, tớ ở đây cùng bạn mà!', 'Ôm một cái rồi cố gắng tiếp nào!']
  },
  {
    id: 'thinking',
    label: 'Suy nghĩ',
    icon: 'surprised',
    durationMs: 3000,
    loop: false,
    tone: 'mint',
    lines: ['Hmm... để tớ nghĩ kỹ xem nào!', 'Câu này thú vị ghê, tính cẩn thận nhé!', 'A ha, sắp ra đáp án rồi!']
  },
  {
    id: 'wave',
    label: 'Vẫy tay',
    icon: 'profile',
    durationMs: 2400,
    loop: false,
    tone: 'sky',
    lines: ['Xin chào bạn nhỏ thân yêu!', 'Chào mừng bạn quay lại học tập!', 'Đập tay chào ngày mới nào!']
  },
  {
    id: 'dance',
    label: 'Nhảy múa',
    icon: 'star',
    durationMs: 3200,
    loop: false,
    tone: 'pink',
    lines: ['La la la~ cùng nhảy ăn mừng nào!', 'Điệu nhảy chiến thắng bắt đầu!', 'Nhịp điệu vui quá đi thôi!']
  },
  {
    id: 'level_up',
    label: 'Lên cấp',
    icon: 'teacher-trophy',
    durationMs: 3400,
    loop: false,
    tone: 'gold',
    lines: ['CHÚC MỪNG LÊN CẤP MỚI!', 'Sức mạnh trí tuệ đã tăng vọt!', 'Bạn đã trở thành siêu sao lớp học!']
  },
  {
    id: 'dress_up',
    label: 'Thay đồ',
    icon: 'gift',
    durationMs: 2200,
    loop: false,
    tone: 'violet',
    lines: ['Ta-da! Bộ đồ mới đẹp không nào?', 'Biến hình thời trang lung linh!', 'Trông tớ thật bảnh bao và đáng yêu!']
  }
];

export const ANIMATION_BY_ID = Object.fromEntries(AVATAR_ANIMATIONS.map((item) => [item.id, item]));

// Các vùng chạm tương tác giống My Talking Tom: xoa đầu, chọc má, cù bụng, đập tay, chạm giày.
export const TOUCH_ZONES = {
  head: {
    id: 'head',
    label: 'Xoa đầu nhân vật',
    animations: ['happy', 'wave'],
    sound: 'giggle',
    lines: ['Hihi, xoa đầu thích quá!', 'Cảm ơn bạn đã khen tớ nhé!', 'Học chăm để xoa đầu nhiều hơn nha!']
  },
  face: {
    id: 'face',
    label: 'Chọc má nhân vật',
    animations: ['happy', 'thinking', 'wave'],
    sound: 'boop',
    lines: ['Á, nhột má tớ quá đi!', 'Hihi, đừng chọc má tớ nữa mà!', 'Bạn gọi tớ có chuyện gì thế?']
  },
  belly: {
    id: 'belly',
    label: 'Cù bụng nhân vật',
    animations: ['dance', 'excited', 'happy'],
    sound: 'tickle',
    lines: ['Hahaha! Nhột bụng quá đi mất!', 'Cười xỉu luôn rồi nè!', 'Thôi thôi, cùng nhảy một điệu nào!']
  },
  hand: {
    id: 'hand',
    label: 'Đập tay với nhân vật',
    animations: ['wave', 'excited'],
    sound: 'pop',
    lines: ['Đập tay nào! High-five!', 'Cố lên, mình làm được mà!', 'Bạn đồng hành số 1 của bạn đây!']
  },
  feet: {
    id: 'feet',
    label: 'Chạm vào giày nhân vật',
    animations: ['excited', 'dance'],
    sound: 'bounce',
    lines: ['Úi! Nhảy lò cò nào!', 'Đôi giày này chạy nhanh lắm đó!', 'Bật cao tới tận mây xanh!']
  }
};

export const HAIR_COLOR_SWATCHES = [
  { id: 'espresso', label: 'Nâu đậm', value: '#3B2820' },
  { id: 'chestnut', label: 'Nâu hạt dẻ', value: '#6E4230' },
  { id: 'midnight', label: 'Đen tuyền', value: '#222634' },
  { id: 'honey', label: 'Vàng mật ong', value: '#D99B38' },
  { id: 'berry', label: 'Hồng dâu', value: '#D95F8C' },
  { id: 'ocean', label: 'Xanh biển', value: '#3B82C4' }
];

const PREVIEW_STORAGE_PREFIX = 'learnsmart-avatar-preview-v1';

export function getPreviewStorageKey(studentId = 'guest') {
  return `${PREVIEW_STORAGE_PREFIX}:${studentId}`;
}

export function createDefaultAvatarState(gender = 'boy', customName = '') {
  const safeGender = gender === 'girl' ? 'girl' : 'boy';
  const preset = AVATAR_GENDERS[safeGender];
  return {
    name: (customName || '').trim().slice(0, 24) || preset.defaultName,
    gender: safeGender,
    level: 1,
    xp: 0,
    appearance: { ...preset.defaultAppearance },
    savedOutfits: []
  };
}

export function normalizeAvatarState(raw, fallbackGender = 'boy') {
  const gender = raw?.gender === 'girl' || raw?.appearance?.gender === 'girl'
    ? 'girl'
    : raw?.gender === 'boy' || raw?.appearance?.gender === 'boy'
      ? 'boy'
      : fallbackGender === 'girl' ? 'girl' : 'boy';
  const base = createDefaultAvatarState(gender);
  if (!raw || typeof raw !== 'object') return base;
  const savedOutfits = Array.isArray(raw.savedOutfits)
    ? raw.savedOutfits
      .filter((entry) => entry && typeof entry === 'object' && entry.appearance)
      .slice(0, 4)
      .map((entry, idx) => ({
        id: String(entry.id || `preset-${idx + 1}`),
        name: String(entry.name || `Bộ đồ ${idx + 1}`).trim().slice(0, 20),
        appearance: { ...base.appearance, ...entry.appearance }
      }))
    : [];
  return {
    ...base,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 24) : base.name,
    gender,
    level: Number.isInteger(raw.level) && raw.level >= 1 ? raw.level : base.level,
    xp: Number.isFinite(raw.xp) && raw.xp >= 0 ? raw.xp : base.xp,
    appearance: {
      ...base.appearance,
      ...(raw.appearance && typeof raw.appearance === 'object' ? raw.appearance : {}),
      gender
    },
    savedOutfits
  };
}

export function pickRandomItem(items, randomFn = Math.random) {
  if (!Array.isArray(items) || !items.length) return null;
  const index = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * items.length);
  return items[index];
}

export function getTouchReaction(zoneId, randomFn = Math.random) {
  const zone = TOUCH_ZONES[zoneId] || TOUCH_ZONES.belly;
  const animation = pickRandomItem(zone.animations, randomFn) || 'happy';
  const message = pickRandomItem(zone.lines, randomFn) || 'Hihi!';
  return {
    zoneId: zone.id,
    animation,
    sound: zone.sound,
    message
  };
}

export function computeAvatarLevel(points = 0) {
  const safePoints = Math.max(0, Math.floor(Number(points) || 0));
  const pointsPerLevel = 50;
  const level = Math.floor(safePoints / pointsPerLevel) + 1;
  const currentLevelPoints = safePoints % pointsPerLevel;
  const progressPercent = Math.round((currentLevelPoints / pointsPerLevel) * 100);
  return {
    level,
    currentLevelPoints,
    nextLevelPoints: pointsPerLevel,
    progressPercent
  };
}

// Tạo màu sáng/tối nhẹ từ hex để tóc và trang phục có chiều sâu hoạt hình 2D.
export function shadeHexColor(hex, percent) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex || '#3B2820';
  const num = parseInt(hex.slice(1), 16);
  const clamp = (value) => Math.max(0, Math.min(255, Math.round(value)));
  const r = clamp(((num >> 16) & 255) + (255 * percent) / 100);
  const g = clamp(((num >> 8) & 255) + (255 * percent) / 100);
  const b = clamp((num & 255) + (255 * percent) / 100);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
