import React, { memo, useId } from 'react';
import { EYE_STYLES, ITEM_BY_ID } from './avatarCatalog.js';
import { shadeHexColor } from './avatarConfig.js';

export const INK = '#452E27';

function resolveItem(itemId, catalogMap) {
  if (!itemId) return null;
  return (catalogMap && catalogMap[itemId]) || ITEM_BY_ID[itemId] || null;
}

// =========================================================================
// BIỂU TƯỢNG TRẮNG SẮC NÉT CHO THANH DANH MỤC DỌC
// =========================================================================
export function CategoryTabIcon({ categoryId }) {
  const props = {
    viewBox: '0 0 36 36',
    width: 24,
    height: 24,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true'
  };
  switch (categoryId) {
    case 'face':
      return <svg {...props}><circle cx="18" cy="18" r="11" /><circle cx="14.5" cy="16" r="1.3" fill="currentColor" stroke="none" /><circle cx="21.5" cy="16" r="1.3" fill="currentColor" stroke="none" /><path d="M14.5 21 Q18 24 21.5 21" /></svg>;
    case 'eyes':
      return <svg {...props}><path d="M6 18 C10.5 11, 25.5 11, 30 18 C25.5 25, 10.5 25, 6 18 Z" /><circle cx="18" cy="18" r="4" fill="currentColor" stroke="none" /></svg>;
    case 'eyebrows':
      return <svg {...props}><path d="M7 20 Q12 14 16.5 18" /><path d="M19.5 18 Q24 14 29 20" /></svg>;
    case 'mouth':
      return <svg {...props}><path d="M9 15 Q18 19 27 15 C26 25, 10 25, 9 15 Z" /></svg>;
    case 'hair':
      return <svg {...props}><path d="M9 28 C7 19, 9 8, 18 8 C27 8, 29 19, 27 28 C23 24, 23 18, 21.5 15.5 C19.5 13, 16.5 13, 14.5 15.5 C13 18, 13 24, 9 28 Z" /></svg>;
    case 'shirt':
      return <svg {...props}><path d="M12 9 L24 9 L30 15 L25 19 L23 17 L23 28 L13 28 L13 17 L11 19 L6 15 Z" /></svg>;
    case 'jacket':
      return <svg {...props}><path d="M11 8 L16 8 L18 15 L20 8 L25 8 L30 15 L26 28 L10 28 L6 15 Z" /><path d="M18 15 L18 28" /></svg>;
    case 'pants':
      return <svg {...props}><path d="M11 8 L25 8 L27 28 L20 28 L18 18 L16 28 L9 28 Z" /></svg>;
    case 'skirt_dress':
      return <svg {...props}><path d="M13 10 L23 10 L29 27 L7 27 Z" /><path d="M16 11 L14 26 M20 11 L22 26" strokeWidth="1.7" /></svg>;
    case 'shoes':
      return <svg {...props}><path d="M7 23 C7 18, 12 16, 18 16 L22 20 L28 21 C30 22, 30 26, 27 26 L9 26 C7 26, 7 25, 7 23 Z" /></svg>;
    case 'glasses':
      return <svg {...props}><circle cx="12" cy="18" r="5" /><circle cx="24" cy="18" r="5" /><path d="M17 18 L19 18" /></svg>;
    case 'hat':
      return <svg {...props}><path d="M9 22 C9 12, 27 12, 27 22 Z" /><path d="M5 23 L31 23" strokeWidth="2.8" /></svg>;
    case 'backpack':
      return <svg {...props}><rect x="9" y="10" width="18" height="19" rx="5" /><path d="M14 10 C14 6.5, 22 6.5, 22 10" /><rect x="13" y="19" width="10" height="6" rx="2" /></svg>;
    case 'accessory':
      return <svg {...props}><path d="M18 6 L21 13.5 L29 14.5 L23 20 L25 28 L18 24 L11 28 L13 20 L7 14.5 L15 13.5 Z" /></svg>;
    default:
      return <svg {...props}><circle cx="18" cy="18" r="9" /></svg>;
  }
}

// =========================================================================
// LỚP TÓC (ĐỘC LẬP — CHỈ RE-RENDER KHI ĐỔI HAIR STYLE HOẶC HAIR COLOR)
// =========================================================================
export const HairBackLayer = memo(function HairBackLayer({ hairStyle, hairColor, uid = 'h' }) {
  const dark = shadeHexColor(hairColor, -22);
  const mid = shadeHexColor(hairColor, -6);
  const gradId = `${uid}-hb`;

  return (
    <>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hairColor} />
          <stop offset="60%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
      </defs>
      {hairStyle === 'girl-bob-wave' ? (
        <g className="chibi-hair-back chibi-hair-sway">
          <path
            d="M74 136 C70 62, 112 38, 160 38 C208 38, 250 62, 246 136 C248 176, 256 200, 268 212 C253 224, 236 226, 222 218 C214 230, 198 230, 186 220 L134 220 C122 230, 106 230, 98 218 C84 226, 67 224, 52 212 C64 200, 72 176, 74 136 Z"
            fill={`url(#${gradId})`}
            stroke={INK}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <ellipse cx="160" cy="150" rx="80" ry="70" fill={dark} opacity="0.32" />
        </g>
      ) : hairStyle === 'girl-twintails' ? (
        <g className="chibi-hair-back chibi-hair-sway">
          <path d="M74 134 C34 146, 30 218, 54 250 C72 268, 94 250, 94 222 C92 192, 92 158, 90 138 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M246 134 C286 146, 290 218, 266 250 C248 268, 226 250, 226 222 C228 192, 228 158, 230 138 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <circle cx="76" cy="142" r="11" fill="#FF7799" stroke={INK} strokeWidth="3" />
          <circle cx="73" cy="139" r="3.5" fill="#FFD1DF" />
          <circle cx="244" cy="142" r="11" fill="#FF7799" stroke={INK} strokeWidth="3" />
          <circle cx="241" cy="139" r="3.5" fill="#FFD1DF" />
          <ellipse cx="160" cy="134" rx="85" ry="80" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
        </g>
      ) : hairStyle === 'girl-long' ? (
        <g className="chibi-hair-back chibi-hair-sway">
          <path
            d="M74 134 C66 196, 62 264, 78 298 C92 312, 114 306, 126 296 C140 304, 180 304, 194 296 C206 306, 228 312, 242 298 C258 264, 254 196, 246 134 C244 62, 208 38, 160 38 C112 38, 76 62, 74 134 Z"
            fill={`url(#${gradId})`}
            stroke={INK}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <path d="M84 190 C80 232, 82 268, 92 292" fill="none" stroke={dark} strokeWidth="3.5" strokeLinecap="round" opacity="0.35" />
          <path d="M236 190 C240 232, 238 268, 228 292" fill="none" stroke={dark} strokeWidth="3.5" strokeLinecap="round" opacity="0.35" />
        </g>
      ) : hairStyle === 'girl-buns' ? (
        <g className="chibi-hair-back">
          <circle cx="84" cy="70" r="27" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="236" cy="70" r="27" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <path d="M94 92 Q105 84 110 74" fill="none" stroke="#FF7799" strokeWidth="7" strokeLinecap="round" />
          <path d="M226 92 Q215 84 210 74" fill="none" stroke="#FF7799" strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="160" cy="134" rx="85" ry="78" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
        </g>
      ) : hairStyle === 'boy-curly' ? (
        <g className="chibi-hair-back">
          <circle cx="96" cy="96" r="31" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="132" cy="64" r="33" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="188" cy="64" r="33" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="224" cy="96" r="31" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="80" cy="134" r="23" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
          <circle cx="240" cy="134" r="23" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
        </g>
      ) : (
        <g className="chibi-hair-back">
          <ellipse cx="160" cy="128" rx="86" ry="80" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" />
        </g>
      )}
    </>
  );
});

export const HairFrontLayer = memo(function HairFrontLayer({ hairStyle, hairColor, catalogMap, uid = 'h' }) {
  const item = resolveItem(hairStyle, catalogMap);
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  const light = shadeHexColor(hairColor, 28);
  const dark = shadeHexColor(hairColor, -18);
  const gradId = `${uid}-hf`;

  return (
    <>
      <defs>
        <radialGradient id={gradId} cx="42%" cy="22%" r="72%">
          <stop offset="0%" stopColor={light} />
          <stop offset="52%" stopColor={hairColor} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
      </defs>
      {hairStyle === 'girl-bob-wave' || hairStyle === 'girl-long' ? (
        <g className="chibi-hair-front">
          <path d="M84 142 C108 128, 134 114, 148 92 C164 106, 182 120, 196 134 C212 124, 228 130, 238 144" fill="none" stroke="rgba(90,48,30,0.16)" strokeWidth="8" strokeLinecap="round" />
          <path d="M74 146 C72 74, 110 40, 160 40 C210 40, 248 74, 246 146 C236 130, 224 122, 214 128 C208 110, 198 100, 186 92 C192 106, 196 118, 194 128 C180 108, 162 94, 146 84 C132 108, 114 122, 92 132 C84 134, 78 140, 74 146 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M108 78 C128 62, 158 58, 188 68" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.28" />
        </g>
      ) : hairStyle === 'girl-twintails' || hairStyle === 'girl-buns' ? (
        <g className="chibi-hair-front">
          <path d="M76 144 C74 74, 112 42, 160 42 C208 42, 246 74, 244 144 C232 122, 218 110, 204 114 C196 126, 188 130, 180 116 C168 134, 152 134, 140 116 C132 130, 124 126, 116 114 C102 110, 88 122, 76 144 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M112 78 C134 62, 164 62, 192 74" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.28" />
        </g>
      ) : hairStyle === 'boy-sidepart' ? (
        <g className="chibi-hair-front">
          <path d="M76 140 C74 72, 112 42, 160 42 C210 42, 246 72, 244 140 C234 118, 216 106, 198 108 C176 92, 142 96, 114 116 C100 110, 86 120, 76 140 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M112 78 C134 64, 162 62, 186 70" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.26" />
        </g>
      ) : hairStyle === 'boy-bowl' ? (
        <g className="chibi-hair-front">
          <path d="M74 136 C74 68, 110 42, 160 42 C210 42, 246 68, 246 136 C214 118, 106 118, 74 136 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M114 78 C138 64, 178 64, 204 78" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.26" />
        </g>
      ) : hairStyle === 'boy-curly' ? (
        <g className="chibi-hair-front">
          <path d="M76 134 C82 96, 104 82, 126 98 C138 78, 174 78, 188 98 C210 82, 236 96, 244 134 C236 116, 220 112, 206 118 C194 102, 172 104, 160 118 C148 104, 126 102, 114 118 C100 112, 84 116, 76 134 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        </g>
      ) : (
        <g className="chibi-hair-front">
          <path d="M88 132 C108 118, 130 124, 144 130 C158 118, 172 132, 186 122 C202 126, 220 122, 234 136" fill="none" stroke="rgba(90,48,30,0.16)" strokeWidth="7" strokeLinecap="round" />
          <path d="M76 142 C74 74, 112 42, 160 42 C208 42, 246 74, 244 142 C234 120, 220 108, 206 118 C200 100, 186 108, 174 124 C166 100, 152 102, 142 124 C132 106, 120 104, 110 118 C96 108, 86 120, 76 142 Z" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M144 45 C140 24, 166 20, 174 42 C184 26, 202 34, 194 52" fill={`url(#${gradId})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M110 78 C132 62, 162 60, 190 70" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.28" />
        </g>
      )}
    </>
  );
});

// =========================================================================
// LỚP KHUÔN MẶT (EYEBROWS + EYES + MOUTH)
// =========================================================================
export const FaceExpressionLayer = memo(function FaceExpressionLayer({
  eyeStyle = 'glossy',
  eyebrowStyle = 'classic',
  mouthStyle = 'happy-open',
  hairColor = '#6A4433',
  animation,
  eyeOffset,
  blinking,
  hovered,
  uid = 'f'
}) {
  const eyeDef = EYE_STYLES.find((e) => e.id === eyeStyle) || EYE_STYLES[0];
  const browColor = shadeHexColor(hairColor, -8);

  const isHappyAnim = animation === 'happy' || animation === 'dance' || animation === 'level_up' || animation === 'dress_up';
  const isExcitedAnim = animation === 'excited';
  const isSadAnim = animation === 'sad';
  const isThinkAnim = animation === 'thinking';

  const px = isThinkAnim ? 4 : eyeOffset.x;
  const py = isThinkAnim ? -3.5 : eyeOffset.y;

  const scleraId = `${uid}-sclera`;
  const irisId = `${uid}-iris`;
  const blushId = `${uid}-blush`;

  const renderEye = (cx, cy, isLeft) => {
    if (blinking) {
      return <path d={`M${cx - 17} ${cy + 3} Q${cx} ${cy + 13} ${cx + 17} ${cy + 3}`} fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />;
    }
    if (isHappyAnim || eyeStyle === 'happy-arc') {
      return <path d={`M${cx - 16} ${cy + 6} Q${cx} ${cy - 12} ${cx + 16} ${cy + 6}`} fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />;
    }
    if (eyeStyle === 'wink' && !isLeft && animation === 'idle') {
      return <path d={`M${cx - 15} ${cy + 3} Q${cx} ${cy - 9} ${cx + 15} ${cy + 3}`} fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />;
    }
    if (isExcitedAnim) {
      return (
        <g>
          <path d={`M${cx} ${cy - 17} L${cx + 5} ${cy - 5} L${cx + 18} ${cy} L${cx + 5} ${cy + 5} L${cx} ${cy + 18} L${cx - 5} ${cy + 5} L${cx - 18} ${cy} L${cx - 5} ${cy - 5} Z`} fill="#FFD23F" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx={cx - 4} cy={cy - 4} r="3.5" fill="#FFFFFF" />
        </g>
      );
    }

    return (
      <g>
        <circle cx={cx} cy={cy} r="21.5" fill={`url(#${scleraId})`} stroke={INK} strokeWidth="3.2" />
        <path d={`M${cx - 20.5} ${cy - 5} A21.5 21.5 0 0 1 ${cx + 20.5} ${cy - 5}`} fill="none" stroke={INK} strokeWidth="5.2" strokeLinecap="round" />
        <g transform={`translate(${px}, ${py})`}>
          <circle cx={cx} cy={cy + 2} r="14.5" fill={`url(#${irisId})`} />
          <circle cx={cx} cy={cy + 2} r="8.2" fill="#171216" opacity="0.88" />
          <path d={`M${cx - 9} ${cy + 9} Q${cx} ${cy + 16.5} ${cx + 9} ${cy + 9}`} fill="none" stroke="#B6D2FF" strokeWidth="3.4" strokeLinecap="round" opacity="0.78" />
          <circle cx={cx - 5.5} cy={cy - 4.5} r="5.4" fill={eyeDef.highlight} />
          <circle cx={cx + 6} cy={cy + 5.5} r="2.4" fill="#FFFFFF" opacity="0.92" />
          {eyeStyle === 'starry' && (
            <path d={`M${cx + 5} ${cy - 6} L${cx + 6.5} ${cy - 3} L${cx + 9.5} ${cy - 1.5} L${cx + 6.5} ${cy} L${cx + 5} ${cy + 3} L${cx + 3.5} ${cy} L${cx + 0.5} ${cy - 1.5} L${cx + 3.5} ${cy - 3} Z`} fill="#FFE873" />
          )}
        </g>
      </g>
    );
  };

  const browStroke = eyebrowStyle === 'bold' ? 4.8 : eyebrowStyle === 'soft' ? 3 : 3.9;
  let browL = 'M102 126 Q122 117 138 124';
  let browR = 'M182 124 Q198 117 218 126';
  if (isSadAnim) {
    browL = 'M102 132 Q122 125 138 119';
    browR = 'M182 119 Q198 125 218 132';
  } else if (isThinkAnim) {
    browL = 'M102 126 Q122 120 138 125';
    browR = 'M182 118 Q198 112 218 122';
  } else if (eyebrowStyle === 'cheerful' || isHappyAnim || isExcitedAnim) {
    browL = 'M102 121 Q122 111 138 120';
    browR = 'M182 120 Q198 111 218 121';
  }

  let mouth;
  if (isSadAnim) {
    mouth = <path d="M148 197 Q160 187 172 197" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />;
  } else if (isThinkAnim || mouthStyle === 'surprised') {
    mouth = <ellipse cx="160" cy="193" rx="6.5" ry="7.5" fill="#EA6B7C" stroke={INK} strokeWidth="3.2" />;
  } else if (isExcitedAnim || animation === 'level_up' || animation === 'dance' || mouthStyle === 'big-grin') {
    mouth = (
      <g>
        <path d="M143 184 Q160 180 177 184 C176 203, 144 203, 143 184 Z" fill="#C94658" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M148 195 Q160 189 172 195 Q160 202 148 195 Z" fill="#FF97AA" />
      </g>
    );
  } else if (mouthStyle === 'cat-smile' && !hovered) {
    mouth = <path d="M146 190 Q153 198 160 190 Q167 198 174 190" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />;
  } else if (mouthStyle === 'sweet-smile' && !hovered && animation === 'idle') {
    mouth = <path d="M147 189 Q160 200 173 189" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />;
  } else {
    mouth = (
      <g>
        <path d="M146 185 Q160 182 174 185 C173 201, 147 201, 146 185 Z" fill="#BA3E52" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M150 194 Q160 189 170 194 Q160 200 150 194 Z" fill="#FF97AA" />
      </g>
    );
  }

  const blushOpacity = isHappyAnim || isExcitedAnim || hovered ? 0.78 : isSadAnim ? 0.28 : 0.56;

  return (
    <g className="chibi-face-expression">
      <defs>
        <linearGradient id={scleraId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DDE2F2" />
          <stop offset="32%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F8F9FF" />
        </linearGradient>
        <radialGradient id={irisId} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor={shadeHexColor(eyeDef.iris, 24)} />
          <stop offset="65%" stopColor={eyeDef.iris} />
          <stop offset="100%" stopColor="#120E14" />
        </radialGradient>
        <radialGradient id={blushId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FF7E9A" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FF7E9A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={browL} fill="none" stroke={browColor} strokeWidth={browStroke} strokeLinecap="round" />
      <path d={browR} fill="none" stroke={browColor} strokeWidth={browStroke} strokeLinecap="round" />
      {renderEye(120, 157, true)}
      {renderEye(200, 157, false)}
      <ellipse cx="160" cy="175" rx="3.4" ry="2.2" fill="#E39D83" opacity="0.7" />
      <circle cx="159" cy="174" r="1.1" fill="#FFF2E8" opacity="0.9" />
      <ellipse cx="98" cy="180" rx="18" ry="11" fill={`url(#${blushId})`} opacity={blushOpacity} />
      <ellipse cx="222" cy="180" rx="18" ry="11" fill={`url(#${blushId})`} opacity={blushOpacity} />
      {mouth}
    </g>
  );
});

// =========================================================================
// LỚP GIÀY (SHOES) & LỚP CHÂN/QUẦN (BODY + PANTS)
// =========================================================================
export const ShoesLayer = memo(function ShoesLayer({ itemId, catalogMap }) {
  const item = resolveItem(itemId, catalogMap) || ITEM_BY_ID['shoes-navy-school'];
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  const palette = item?.visual || { main: '#3C5899', sole: '#FFFFFF', lace: '#95B5F5' };
  const mainLight = shadeHexColor(palette.main, 18);
  const mainDark = shadeHexColor(palette.main, -16);
  return (
    <>
      <g className="chibi-shoe-left">
        <path d="M124 348 C122 338, 129 333, 141 333 C151 333, 156 340, 156 352 L156 360 C156 365, 151 368, 138 368 L126 368 C115 368, 114 358, 124 348 Z" fill={palette.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M127 346 C130 339, 140 337, 147 341" fill="none" stroke={mainLight} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
        <path d="M119 361 L154 361" stroke={palette.sole} strokeWidth="5" strokeLinecap="round" />
        <path d="M120 365 L153 365" stroke={mainDark} strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <path d="M132 346 Q138 342 144 346" fill="none" stroke={palette.lace} strokeWidth="3.2" strokeLinecap="round" />
      </g>
      <g className="chibi-shoe-right">
        <path d="M196 348 C198 338, 191 333, 179 333 C169 333, 164 340, 164 352 L164 360 C164 365, 169 368, 182 368 L194 368 C205 368, 206 358, 196 348 Z" fill={palette.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M173 341 C180 337, 190 339, 193 346" fill="none" stroke={mainLight} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
        <path d="M166 361 L201 361" stroke={palette.sole} strokeWidth="5" strokeLinecap="round" />
        <path d="M167 365 L200 365" stroke={mainDark} strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <path d="M176 346 Q182 342 188 346" fill="none" stroke={palette.lace} strokeWidth="3.2" strokeLinecap="round" />
      </g>
    </>
  );
});

export const LegsAndPantsLayer = memo(function LegsAndPantsLayer({ pantsId, skirtId, dressId, shoesId, skinTone, catalogMap }) {
  const pantsItem = !dressId && !skirtId && pantsId ? resolveItem(pantsId, catalogMap) : null;
  const skinShadow = shadeHexColor(skinTone, -14);
  const isLong = pantsItem?.visual?.length === 'long';
  const isShort = pantsItem?.visual && !isLong;
  const longColor = isLong ? pantsItem.visual.color : null;
  const shortColor = isShort ? pantsItem.visual.color : null;
  const isPlaid = Boolean(pantsItem?.visual?.plaid);

  return (
    <g className="chibi-legs">
      <g className="chibi-leg-left">
        <rect x="131" y="290" width="21" height="52" rx="10" fill={skinTone} stroke={INK} strokeWidth="3.4" />
        <rect x="133" y="292" width="17" height="10" rx="4" fill={skinShadow} opacity="0.4" />
        {!isLong && <rect x="131" y="320" width="21" height="22" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3" />}
        {longColor && (
          <>
            <rect x="128" y="286" width="27" height="56" rx="9" fill={longColor} stroke={INK} strokeWidth="3.4" />
            {isPlaid && <path d="M137 288 L137 340 M146 288 L146 340 M130 304 L153 304 M130 322 L153 322" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />}
            <rect x="132" y="290" width="6" height="46" rx="3" fill="#FFFFFF" opacity="0.16" />
          </>
        )}
      </g>
      <g className="chibi-leg-right">
        <rect x="168" y="290" width="21" height="52" rx="10" fill={skinTone} stroke={INK} strokeWidth="3.4" />
        <rect x="170" y="292" width="17" height="10" rx="4" fill={skinShadow} opacity="0.4" />
        {!isLong && <rect x="168" y="320" width="21" height="22" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3" />}
        {longColor && (
          <>
            <rect x="165" y="286" width="27" height="56" rx="9" fill={longColor} stroke={INK} strokeWidth="3.4" />
            {isPlaid && <path d="M174 288 L174 340 M183 288 L183 340 M167 304 L190 304 M167 322 L190 322" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />}
            <rect x="169" y="290" width="6" height="46" rx="3" fill="#FFFFFF" opacity="0.16" />
          </>
        )}
      </g>
      {pantsItem?.assetUrl ? (
        <image href={pantsItem.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />
      ) : shortColor && (
        <g>
          <path d="M124 282 L196 282 L201 314 L166 314 L160 301 L154 314 L119 314 Z" fill={shortColor} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M128 286 L192 286" stroke="#FFFFFF" strokeWidth="3" opacity="0.2" strokeLinecap="round" />
          {pantsItem?.visual?.belt && <rect x="124" y="281" width="72" height="8" rx="3" fill={pantsItem.visual.belt} stroke={INK} strokeWidth="2.6" />}
        </g>
      )}
      <ShoesLayer itemId={shoesId} catalogMap={catalogMap} />
    </g>
  );
});

// =========================================================================
// LỚP TAY (ARMS) — TỰ ĐỒNG BỘ TAY ÁO VỚI JACKET HOẶC SHIRT
// =========================================================================
export const ArmsLayer = memo(function ArmsLayer({ shirtId, jacketId, dressId, skinTone, catalogMap }) {
  const jacket = resolveItem(jacketId, catalogMap)?.visual;
  const dress = resolveItem(dressId, catalogMap)?.visual;
  const shirt = resolveItem(shirtId, catalogMap)?.visual;

  let sleeveColor = '#FFFFFF';
  let longSleeve = false;

  if (jacket?.longSleeve) {
    sleeveColor = jacket.main;
    longSleeve = true;
  } else if (dress) {
    sleeveColor = dress.main;
  } else if (shirt) {
    sleeveColor = shirt.main;
    longSleeve = Boolean(shirt.longSleeve);
  }

  return (
    <>
      <g className="chibi-arm-left">
        <path d="M126 232 C106 244, 96 266, 98 286" fill="none" stroke={INK} strokeWidth="20.5" strokeLinecap="round" />
        <path d="M126 232 C106 244, 96 266, 98 286" fill="none" stroke={longSleeve ? sleeveColor : skinTone} strokeWidth="14" strokeLinecap="round" />
        <path d="M123 234 C108 244, 100 262, 101 278" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.28" />
        {!longSleeve && (
          <path d="M128 224 C110 230, 102 244, 100 260 L121 264 C124 252, 128 242, 132 234 Z" fill={sleeveColor} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        )}
        <circle cx="97" cy="288" r="10.5" fill={skinTone} stroke={INK} strokeWidth="3.2" />
        <circle cx="94" cy="285" r="3" fill="#FFFFFF" opacity="0.35" />
      </g>
      <g className="chibi-arm-right">
        <path d="M194 232 C214 244, 224 266, 222 286" fill="none" stroke={INK} strokeWidth="20.5" strokeLinecap="round" />
        <path d="M194 232 C214 244, 224 266, 222 286" fill="none" stroke={longSleeve ? sleeveColor : skinTone} strokeWidth="14" strokeLinecap="round" />
        <path d="M197 234 C212 244, 220 262, 219 278" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.28" />
        {!longSleeve && (
          <path d="M192 224 C210 230, 218 244, 220 260 L199 264 C196 252, 192 242, 188 234 Z" fill={sleeveColor} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        )}
        <circle cx="223" cy="288" r="10.5" fill={skinTone} stroke={INK} strokeWidth="3.2" />
        <circle cx="220" cy="285" r="3" fill="#FFFFFF" opacity="0.35" />
      </g>
    </>
  );
});

function PleatedSkirt({ color, stripe }) {
  return (
    <g className="chibi-skirt">
      <path d="M122 278 L198 278 L216 322 C188 331, 132 331, 104 322 Z" fill={color} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M138 280 L130 324 M153 280 L150 326 M167 280 L170 326 M182 280 L190 324" stroke={INK} strokeWidth="2.2" opacity="0.4" />
      <path d="M126 283 L194 283" stroke="#FFFFFF" strokeWidth="3" opacity="0.22" strokeLinecap="round" />
      {stripe && <path d="M109 314 C136 322, 184 322, 211 314" fill="none" stroke={stripe} strokeWidth="3.5" strokeLinecap="round" />}
    </g>
  );
}

// =========================================================================
// LỚP ÁO (SHIRT / DRESS) & VÁY (SKIRT) — ĐỘC LẬP HOÀN TOÀN
// =========================================================================
export const ShirtAndSkirtLayer = memo(function ShirtAndSkirtLayer({ shirtId, skirtId, dressId, skinTone, catalogMap }) {
  const neckShadow = shadeHexColor(skinTone, -16);
  const dressItem = dressId ? resolveItem(dressId, catalogMap) : null;

  if (dressItem) {
    if (dressItem.assetUrl) {
      return <image href={dressItem.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
    }
    const d = dressItem.visual || { main: '#FF9ECF', trim: '#FFF0F7', bow: '#A874F5' };
    return (
      <g className="chibi-outfit-dress">
        <rect x="148" y="206" width="24" height="22" rx="8" fill={skinTone} stroke={INK} strokeWidth="3.2" />
        <ellipse cx="160" cy="214" rx="12" ry="5" fill={neckShadow} opacity="0.55" />
        <path d="M126 224 C126 218, 194 218, 194 224 L216 322 C188 332, 132 332, 104 322 Z" fill={d.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M138 221 L153 239 L160 229 L167 239 L182 221 Z" fill={d.trim} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
        <rect x="122" y="268" width="76" height="10" rx="5" fill={d.trim} stroke={INK} strokeWidth="2.6" />
        <circle cx="160" cy="273" r="8" fill={d.bow} stroke={INK} strokeWidth="2.6" />
      </g>
    );
  }

  const shirtItem = resolveItem(shirtId, catalogMap) || ITEM_BY_ID['shirt-school-white'];
  const s = shirtItem?.visual || { main: '#FFFFFF', collar: '#FFFFFF', tie: '#37589E' };
  const skirtItem = skirtId ? resolveItem(skirtId, catalogMap) : null;

  return (
    <g className="chibi-shirt-layer">
      <rect x="148" y="206" width="24" height="22" rx="8" fill={skinTone} stroke={INK} strokeWidth="3.2" />
      <ellipse cx="160" cy="214" rx="12" ry="5" fill={neckShadow} opacity="0.55" />
      {shirtItem?.assetUrl ? (
        <image href={shirtItem.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />
      ) : (
        <>
          <path d="M124 224 C124 218, 196 218, 196 224 L199 288 L121 288 Z" fill={s.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          {s.stripe && <path d="M125 240 L195 240 M124 256 L196 256 M123 272 L197 272" stroke={s.stripe} strokeWidth="6" />}
          {s.collar && <path d="M138 220 L153 236 L160 225 L167 236 L182 220 Z" fill={s.collar} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />}
          {s.tie && <path d="M160 227 L153 257 L160 266 L167 257 Z" fill={s.tie} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />}
          {s.number && <text x="160" y="268" textAnchor="middle" fontSize="27" fontWeight="900" fontFamily="Baloo 2, sans-serif" fill="#FFFFFF" stroke={s.collar || '#58BFA5'} strokeWidth="2">{s.number}</text>}
          {s.star && <path d="M160 245 L164 254 L174 255 L166 261 L169 271 L160 265 L151 271 L154 261 L146 255 L156 254 Z" fill="#FFD23F" stroke={INK} strokeWidth="2.2" />}
          {s.rainbow && (
            <>
              <path d="M132 272 A28 24 0 0 1 188 272" fill="none" stroke="#FF6B6B" strokeWidth="5.5" />
              <path d="M138 272 A22 19 0 0 1 182 272" fill="none" stroke="#FFD93D" strokeWidth="5" />
              <path d="M144 272 A16 14 0 0 1 176 272" fill="none" stroke="#4D96FF" strokeWidth="4.5" />
            </>
          )}
        </>
      )}
      {skirtItem?.assetUrl ? (
        <image href={skirtItem.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />
      ) : skirtItem?.visual && (
        <PleatedSkirt color={skirtItem.visual.main} stripe={skirtItem.visual.stripe} />
      )}
    </g>
  );
});

// =========================================================================
// LỚP ÁO KHOÁC (JACKET) — MẶC ĐÈ ĐỘC LẬP LÊN TRÊN LỚP SHIRT!
// =========================================================================
export const JacketLayer = memo(function JacketLayer({ jacketId, catalogMap }) {
  if (!jacketId) return null;
  const item = resolveItem(jacketId, catalogMap);
  if (!item) return null;
  if (item.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  const v = item.visual || { type: 'vest', main: '#FFE14D', trim: '#E5B724' };

  if (v.type === 'vest') {
    // Áo gile cổ chữ V khoe phần áo sơ mi và cà vạt ở giữa!
    return (
      <g className="chibi-jacket-layer">
        <path
          d="M124 224 C124 220, 140 220, 142 221 L160 250 L178 221 C180 220, 196 220, 196 224 L199 286 L121 286 Z"
          fill={v.main}
          stroke={INK}
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path d="M142 222 L160 250 L178 222" fill="none" stroke={v.trim || INK} strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M123 280 L197 280" stroke={v.trim || INK} strokeWidth="3" opacity="0.65" />
      </g>
    );
  }

  if (v.type === 'open-vest') {
    return (
      <g className="chibi-jacket-layer">
        <path d="M124 222 L150 222 L150 288 L121 288 Z" fill={v.main} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M170 222 L196 222 L199 288 L170 288 Z" fill={v.main} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <rect x="126" y="256" width="19" height="17" rx="3" fill={v.pocket || '#53704C'} stroke={INK} strokeWidth="2.4" />
        <rect x="175" y="256" width="19" height="17" rx="3" fill={v.pocket || '#53704C'} stroke={INK} strokeWidth="2.4" />
      </g>
    );
  }

  if (v.type === 'blazer') {
    return (
      <g className="chibi-jacket-layer">
        <path d="M123 224 C123 219, 142 219, 144 221 L160 258 L176 221 C178 219, 197 219, 197 224 L200 293 L120 293 Z" fill={v.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M135 223 L149 257 M185 223 L171 257" stroke={v.trim || '#F4C95D'} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M121 287 L199 287" stroke={v.trim || '#F4C95D'} strokeWidth="2.4" opacity="0.85" />
        <circle cx="151" cy="272" r="3.2" fill={v.trim || '#FFD23F'} />
        <circle cx="169" cy="272" r="3.2" fill={v.trim || '#FFD23F'} />
        <rect x="172" y="242" width="14" height="11" rx="2.5" fill="rgba(255,255,255,0.12)" stroke={v.trim || '#F4C95D'} strokeWidth="1.8" />
      </g>
    );
  }

  // Coat / Scientist Lab / Trench
  return (
    <g className="chibi-jacket-layer">
      <path d="M123 224 C123 219, 144 219, 146 221 L150 306 L117 306 Z" fill={v.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M197 224 C197 219, 176 219, 174 221 L170 306 L203 306 Z" fill={v.main} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M140 222 L150 248 M180 222 L170 248" stroke={v.lapel || INK} strokeWidth="3.2" strokeLinecap="round" />
    </g>
  );
});

// =========================================================================
// BALO, KÍNH, MŨ, PHỤ KIỆN — MỖI LỚP ĐỘC LẬP CÓ MEMO & HỖ TRỢ PNG/WEBP
// =========================================================================
export const BackpackLayer = memo(function BackpackLayer({ itemId, catalogMap }) {
  if (!itemId) return null;
  const item = resolveItem(itemId, catalogMap);
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  const palette = item?.visual || { main: '#FFB830', pocket: '#FFE08A', accent: '#E8741E' };
  return (
    <g className="chibi-layer-backpack" aria-hidden="true">
      <rect x="96" y="218" width="128" height="90" rx="28" fill={palette.main} stroke={INK} strokeWidth="3.4" />
      <rect x="108" y="256" width="104" height="40" rx="14" fill={palette.pocket} stroke={INK} strokeWidth="2.8" />
      <circle cx="110" cy="230" r="8" fill={palette.accent} />
      <circle cx="210" cy="230" r="8" fill={palette.accent} />
    </g>
  );
});

export const BackpackStrapsOverlay = memo(function BackpackStrapsOverlay({ itemId, catalogMap }) {
  if (!itemId) return null;
  const palette = resolveItem(itemId, catalogMap)?.visual || { accent: '#E8741E' };
  return (
    <g className="chibi-backpack-straps" aria-hidden="true">
      <path d="M125 222 C120 246, 121 266, 127 284" fill="none" stroke={palette.accent} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M195 222 C200 246, 199 266, 193 284" fill="none" stroke={palette.accent} strokeWidth="8.5" strokeLinecap="round" />
    </g>
  );
});

export const GlassesLayer = memo(function GlassesLayer({ itemId, catalogMap }) {
  if (!itemId) return null;
  const item = resolveItem(itemId, catalogMap);
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  const visual = item?.visual || { shape: 'round', frame: '#2E4057', lens: 'rgba(255,255,255,0.28)' };
  if (visual.shape === 'square') {
    return (
      <g className="chibi-glasses" aria-hidden="true">
        <rect x="94" y="138" width="52" height="36" rx="10" fill={visual.lens} stroke={visual.frame} strokeWidth="4.4" />
        <rect x="174" y="138" width="52" height="36" rx="10" fill={visual.lens} stroke={visual.frame} strokeWidth="4.4" />
        <path d="M146 154 L174 154" stroke={visual.frame} strokeWidth="4.4" />
        <path d="M84 150 L94 152 M226 152 L236 150" stroke={visual.frame} strokeWidth="3.6" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g className="chibi-glasses" aria-hidden="true">
      <circle cx="120" cy="157" r="25" fill={visual.lens} stroke={visual.frame} strokeWidth="4.2" />
      <circle cx="200" cy="157" r="25" fill={visual.lens} stroke={visual.frame} strokeWidth="4.2" />
      <path d="M107 146 Q113 140 122 142" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
      <path d="M187 146 Q193 140 202 142" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
      <path d="M145 157 Q160 151 175 157" fill="none" stroke={visual.frame} strokeWidth="4.2" />
      <path d="M86 151 L95 155 M225 155 L234 151" stroke={visual.frame} strokeWidth="3.6" strokeLinecap="round" />
    </g>
  );
});

export const HatLayer = memo(function HatLayer({ itemId, catalogMap }) {
  if (!itemId) return null;
  const item = resolveItem(itemId, catalogMap);
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  if (itemId === 'hat-academy') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M74 78 C72 28, 114 14, 160 14 C206 14, 248 28, 246 78 C220 90, 100 90, 74 78 Z" fill="#2A3A63" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
        <path d="M86 78 C118 68, 202 68, 234 78 L230 90 C198 98, 122 98, 90 90 Z" fill="#1D2744" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M90 78 C122 70, 198 70, 230 78" fill="none" stroke="#F6C84C" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="160" cy="46" r="14" fill="#F6C84C" stroke={INK} strokeWidth="2.8" />
        <path d="M160 36 L163 43 L170 44 L165 48 L166 55 L160 51 L154 55 L155 48 L150 44 L157 43 Z" fill="#FFF7D6" stroke="#8C6214" strokeWidth="1.5" />
      </g>
    );
  }
  if (itemId === 'hat-crown') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M122 58 L116 20 L142 38 L160 10 L178 38 L204 20 L198 58 Z" fill="#FFD23F" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
        <circle cx="160" cy="40" r="5.5" fill="#FF5A64" />
        <circle cx="137" cy="44" r="4.5" fill="#5FD6FF" />
        <circle cx="183" cy="44" r="4.5" fill="#6EE59A" />
      </g>
    );
  }
  if (itemId === 'hat-cap') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M90 74 C98 28, 222 28, 230 74 Z" fill="#3D8EE6" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
        <path d="M84 74 Q160 60 254 78 Q216 90 88 82 Z" fill="#FF6B4A" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <circle cx="160" cy="52" r="9" fill="#FFD23F" stroke={INK} strokeWidth="2.8" />
      </g>
    );
  }
  if (itemId === 'hat-bunny') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M104 64 Q160 42 216 64" fill="none" stroke="#FF7EB6" strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="122" cy="28" rx="13" ry="30" transform="rotate(-14 122 28)" fill="#FFFDF9" stroke={INK} strokeWidth="3.4" />
        <ellipse cx="122" cy="30" rx="6" ry="18" transform="rotate(-14 122 30)" fill="#FFA8CC" />
        <ellipse cx="198" cy="28" rx="13" ry="30" transform="rotate(14 198 28)" fill="#FFFDF9" stroke={INK} strokeWidth="3.4" />
        <ellipse cx="198" cy="30" rx="6" ry="18" transform="rotate(14 198 30)" fill="#FFA8CC" />
      </g>
    );
  }
  if (itemId === 'hat-beret') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M92 72 C84 36, 152 16, 218 46 C234 54, 228 74, 206 74 Z" fill="#E34B5A" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
        <path d="M156 26 L160 15" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
      </g>
    );
  }
  if (itemId === 'hat-grad') {
    return (
      <g className="chibi-hat" aria-hidden="true">
        <path d="M114 54 L206 54 L202 74 Q160 82 118 74 Z" fill="#2A344B" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <polygon points="160,18 242,46 160,64 78,46" fill="#35425E" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M236 48 L236 82" stroke="#FFD23F" strokeWidth="4" strokeLinecap="round" />
        <circle cx="236" cy="84" r="6" fill="#FFD23F" stroke={INK} strokeWidth="2.4" />
      </g>
    );
  }
  return null;
});

export const AccessoryLayer = memo(function AccessoryLayer({ itemId, catalogMap }) {
  if (!itemId) return null;
  const item = resolveItem(itemId, catalogMap);
  if (item?.assetUrl) {
    return <image href={item.assetUrl} x="0" y="0" width="320" height="400" preserveAspectRatio="xMidYMid meet" />;
  }
  if (itemId === 'acc-star-clip') {
    return (
      <g className="chibi-accessory" aria-hidden="true">
        <path d="M218 94 L222 103 L232 104 L225 111 L227 121 L218 116 L209 121 L211 111 L204 104 L214 103 Z" fill="#FFD23F" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      </g>
    );
  }
  if (itemId === 'acc-bow-pink') {
    return (
      <g className="chibi-accessory" aria-hidden="true">
        <path d="M212 86 L234 74 L230 98 Z M212 86 L194 72 L196 96 Z" fill="#FF7EB6" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="212" cy="86" r="6" fill="#FFD23F" stroke={INK} strokeWidth="2.6" />
      </g>
    );
  }
  if (itemId === 'acc-red-scarf') {
    return (
      <g className="chibi-accessory" aria-hidden="true">
        <path d="M134 218 Q160 236 186 218 L190 233 Q160 250 130 233 Z" fill="#F03E47" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M167 231 L180 260 L166 255 L157 235 Z" fill="#F03E47" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      </g>
    );
  }
  if (itemId === 'acc-medal-gold') {
    return (
      <g className="chibi-accessory" aria-hidden="true">
        <path d="M144 222 L160 254 L176 222" fill="none" stroke="#3D8EE6" strokeWidth="6" strokeLinejoin="round" />
        <circle cx="160" cy="260" r="12" fill="#FFD23F" stroke={INK} strokeWidth="3" />
        <circle cx="160" cy="260" r="5" fill="#FF9A3D" />
      </g>
    );
  }
  if (itemId === 'acc-magic-wand') {
    return (
      <g className="chibi-accessory" aria-hidden="true">
        <path d="M225 288 L266 228" stroke="#D97B29" strokeWidth="6" strokeLinecap="round" />
        <path d="M266 206 L271 219 L285 220 L274 229 L278 242 L266 235 L254 242 L258 229 L247 220 L261 219 Z" fill="#FFE066" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      </g>
    );
  }
  return null;
});

// =========================================================================
// HÌNH THU NHỎ CHO CÁC THẺ VẬT PHẨM (HỖ TRỢ CẢ PNG/WEBP VÀ SVG)
// =========================================================================
export const CatalogItemThumb = memo(function CatalogItemThumb({ item, hairColor = '#6A4433' }) {
  const uid = useId();
  if (!item) return null;
  if (item.assetUrl) {
    return <img className="wardrobe-thumb-img" src={item.assetUrl} alt="" loading="lazy" />;
  }

  if (item.category === 'hair') {
    const hairViewBox = item.id === 'girl-long'
      ? '36 26 248 296'
      : item.id === 'girl-twintails'
        ? '20 24 280 264'
        : '36 16 248 232';
    return (
      <svg className="wardrobe-thumb-svg" viewBox={hairViewBox} aria-hidden="true">
        <HairBackLayer hairStyle={item.id} hairColor={hairColor} uid={uid} />
        <ellipse cx="160" cy="146" rx="64" ry="58" fill="#FFF7EE" stroke={INK} strokeWidth="3.4" />
        <HairFrontLayer hairStyle={item.id} hairColor={hairColor} uid={uid} />
      </svg>
    );
  }

  if (item.category === 'shirt') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="84 206 152 100" aria-hidden="true">
        <ArmsLayer shirtId={item.id} skinTone="#FFE7D6" />
        <ShirtAndSkirtLayer shirtId={item.id} skinTone="#FFE7D6" />
      </svg>
    );
  }

  if (item.category === 'jacket') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="84 206 152 110" aria-hidden="true">
        <ArmsLayer shirtId="shirt-school-white" jacketId={item.id} skinTone="#FFE7D6" />
        <ShirtAndSkirtLayer shirtId="shirt-school-white" skinTone="#FFE7D6" />
        <JacketLayer jacketId={item.id} />
      </svg>
    );
  }

  if (item.category === 'pants') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="104 274 112 100" aria-hidden="true">
        <LegsAndPantsLayer pantsId={item.id} shoesId="shoes-navy-school" skinTone="#FFE7D6" />
      </svg>
    );
  }

  if (item.category === 'skirt_dress') {
    if (item.slot === 'dress') {
      return (
        <svg className="wardrobe-thumb-svg" viewBox="90 206 140 134" aria-hidden="true">
          <ShirtAndSkirtLayer dressId={item.id} skinTone="#FFE7D6" />
        </svg>
      );
    }
    const v = item.visual || { main: '#37589E', stripe: '#7FA5E8' };
    return (
      <svg className="wardrobe-thumb-svg" viewBox="96 270 128 70" aria-hidden="true">
        <PleatedSkirt color={v.main} stripe={v.stripe} />
      </svg>
    );
  }

  if (item.category === 'shoes') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="104 324 112 56" aria-hidden="true">
        <ShoesLayer itemId={item.id} />
      </svg>
    );
  }

  if (item.category === 'glasses') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="76 116 168 82" aria-hidden="true">
        <GlassesLayer itemId={item.id} />
      </svg>
    );
  }

  if (item.category === 'hat') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="62 -2 196 108" aria-hidden="true">
        <HatLayer itemId={item.id} />
      </svg>
    );
  }

  if (item.category === 'backpack') {
    return (
      <svg className="wardrobe-thumb-svg" viewBox="84 206 152 114" aria-hidden="true">
        <BackpackLayer itemId={item.id} />
      </svg>
    );
  }

  if (item.category === 'accessory') {
    const viewBoxes = {
      'acc-star-clip': '190 82 54 50',
      'acc-bow-pink': '184 64 60 44',
      'acc-red-scarf': '120 210 80 58',
      'acc-medal-gold': '130 214 60 66',
      'acc-magic-wand': '218 198 76 98'
    };
    return (
      <svg className="wardrobe-thumb-svg" viewBox={viewBoxes[item.id] || '120 200 80 80'} aria-hidden="true">
        <AccessoryLayer itemId={item.id} />
      </svg>
    );
  }

  return null;
});
