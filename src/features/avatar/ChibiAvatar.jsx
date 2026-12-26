import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AVATAR_GENDERS, shadeHexColor } from './avatarConfig.js';
import {
  AccessoryLayer,
  ArmsLayer,
  BackpackLayer,
  BackpackStrapsOverlay,
  FaceExpressionLayer,
  GlassesLayer,
  HairBackLayer,
  HairFrontLayer,
  HatLayer,
  INK,
  JacketLayer,
  LegsAndPantsLayer,
  ShirtAndSkirtLayer
} from './ChibiParts.jsx';

function EffectsLayer({ animation }) {
  if (animation === 'happy') {
    return (
      <g className="chibi-fx chibi-fx-hearts" aria-hidden="true">
        <text x="42" y="102" fontSize="26">💖</text>
        <text x="248" y="92" fontSize="24">✨</text>
        <text x="256" y="146" fontSize="20">💛</text>
      </g>
    );
  }
  if (animation === 'excited') {
    return (
      <g className="chibi-fx chibi-fx-stars" aria-hidden="true">
        <text x="40" y="92" fontSize="28">⭐</text>
        <text x="248" y="84" fontSize="28">🌟</text>
        <text x="148" y="28" fontSize="26">🎉</text>
      </g>
    );
  }
  if (animation === 'thinking') {
    return (
      <g className="chibi-fx chibi-fx-think" aria-hidden="true">
        <circle cx="248" cy="126" r="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <circle cx="262" cy="108" r="9" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="276" cy="76" rx="28" ry="20" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
        <text x="266" y="84" fontSize="22" fontWeight="900" fill="#FF8A3D">?</text>
      </g>
    );
  }
  if (animation === 'dance') {
    return (
      <g className="chibi-fx chibi-fx-notes" aria-hidden="true">
        <text x="42" y="112" fontSize="28" fill="#FF6B8B">♫</text>
        <text x="250" y="94" fontSize="26" fill="#5CA8FF">♪</text>
        <text x="70" y="54" fontSize="22" fill="#FFB830">♪</text>
      </g>
    );
  }
  if (animation === 'sad') {
    return (
      <g className="chibi-fx chibi-fx-sad" aria-hidden="true">
        <path d="M234 78 C228 78, 225 69, 232 66 C234 56, 249 56, 252 65 C260 65, 261 78, 252 78 Z" fill="#CBE6FF" stroke="#6E9ED6" strokeWidth="2.6" />
        <circle cx="242" cy="90" r="3.5" fill="#7CC0FF" />
      </g>
    );
  }
  if (animation === 'wave') {
    return (
      <g className="chibi-fx chibi-fx-wave" aria-hidden="true">
        <path d="M254 206 C264 196, 268 184, 266 172" fill="none" stroke="#FF9A3D" strokeWidth="4" strokeLinecap="round" />
        <path d="M266 212 C278 200, 282 184, 279 168" fill="none" stroke="#FFD23F" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    );
  }
  if (animation === 'level_up') {
    return (
      <g className="chibi-fx chibi-fx-levelup" aria-hidden="true">
        <circle cx="160" cy="204" r="134" fill="none" stroke="#FFD23F" strokeWidth="6" strokeDasharray="12 10" opacity="0.88" />
        <text x="32" y="88" fontSize="28">🌟</text>
        <text x="256" y="88" fontSize="28">🌟</text>
        <text x="144" y="28" fontSize="30">👑</text>
        <text x="58" y="232" fontSize="22">✨</text>
        <text x="242" y="232" fontSize="22">✨</text>
      </g>
    );
  }
  if (animation === 'dress_up') {
    return (
      <g className="chibi-fx chibi-fx-dressup" aria-hidden="true">
        <ellipse cx="160" cy="242" rx="96" ry="26" fill="none" stroke="#D39BFF" strokeWidth="5" strokeDasharray="16 10" />
        <ellipse cx="160" cy="186" rx="112" ry="30" fill="none" stroke="#FFD23F" strokeWidth="4.5" strokeDasharray="12 12" />
        <text x="48" y="138" fontSize="26">✨</text>
        <text x="246" y="138" fontSize="26">✨</text>
        <text x="148" y="34" fontSize="24">💫</text>
      </g>
    );
  }
  return null;
}

// Modular 2D Chibi Avatar Renderer:
// - Cùng canvas 320x400, cùng hệ tọa độ lắp ghép cho mọi lớp (PNG/WebP trong suốt hoặc SVG).
// - Mỗi lớp độc lập bọc React.memo: đổi Áo/Áo khoác/Quần/Kính/Tóc KHÔNG reload toàn bộ nhân vật.
export default function ChibiAvatar({
  appearance,
  catalog,
  animation = 'idle',
  size = 'lg',
  interactive = true,
  onInteract,
  svgRef,
  className = '',
  label = 'Nhân vật học sinh hoạt hình 2D'
}) {
  const safeGender = appearance?.gender === 'girl' ? 'girl' : 'boy';
  const merged = { ...AVATAR_GENDERS[safeGender].defaultAppearance, ...(appearance || {}), gender: safeGender };
  const hairColor = merged.hairColor || '#6A4433';
  const skinTone = merged.skinTone || '#FFE7D6';
  const skinHighlight = shadeHexColor(skinTone, 14);
  const skinShadow = shadeHexColor(skinTone, -14);

  const catalogMap = useMemo(() => {
    if (!Array.isArray(catalog)) return null;
    return Object.fromEntries(catalog.map((item) => [item.id, item]));
  }, [catalog]);

  const containerRef = useRef(null);
  const uid = useId();
  const glowId = `${uid}-glow`;
  const face3dId = `${uid}-face3d`;
  const [blinking, setBlinking] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const node = containerRef.current;
    let observer;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => setIsVisible(Boolean(entry?.isIntersecting)),
        { threshold: 0.1 }
      );
      observer.observe(node);
    }
    const onVisibility = () => setIsVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isVisible) return undefined;
    let openTimer;
    let nextTimer;
    const scheduleBlink = () => {
      nextTimer = window.setTimeout(() => {
        setBlinking(true);
        openTimer = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 145);
      }, 2400 + Math.random() * 2600);
    };
    scheduleBlink();
    return () => {
      window.clearTimeout(nextTimer);
      window.clearTimeout(openTimer);
    };
  }, [isVisible]);

  const handlePointerMove = (event) => {
    if (!interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    setEyeOffset({
      x: Math.max(-4, Math.min(4, nx * 4)),
      y: Math.max(-3, Math.min(3, ny * 3))
    });
  };

  const handlePointerLeave = () => {
    setHovered(false);
    setEyeOffset({ x: 0, y: 0 });
  };

  const triggerZone = (zoneId) => (event) => {
    if (!interactive) return;
    event.stopPropagation();
    onInteract?.(zoneId);
  };

  const torsoAccessories = ['acc-red-scarf', 'acc-medal-gold', 'acc-magic-wand'];
  const headAccessories = ['acc-star-clip', 'acc-bow-pink'];

  return (
    <div
      ref={containerRef}
      className={`chibi-stage chibi-size-${size} anim-${animation}${isVisible ? '' : ' is-paused'}${hovered ? ' is-hovered' : ''}${interactive ? ' is-interactive' : ''} ${className}`.trim()}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => interactive && setHovered(true)}
      onPointerLeave={handlePointerLeave}
      role="img"
      aria-label={label}
    >
      <svg ref={svgRef} className="chibi-svg" viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFE98A" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FFE98A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={face3dId} cx="42%" cy="32%" r="68%">
            <stop offset="0%" stopColor={skinHighlight} />
            <stop offset="56%" stopColor={skinTone} />
            <stop offset="100%" stopColor={skinShadow} />
          </radialGradient>
        </defs>

        <ellipse className="chibi-shadow" cx="160" cy="374" rx="58" ry="12" fill="rgba(42, 28, 74, 0.24)" />

        {(animation === 'level_up' || animation === 'excited' || animation === 'dress_up') && (
          <circle className="chibi-aura" cx="160" cy="204" r="132" fill={`url(#${glowId})`} />
        )}

        <g className="chibi-root">
          {/* Layer 10: Backpack (sau lưng) */}
          <BackpackLayer itemId={merged.backpack} catalogMap={catalogMap} />

          {/* Layer 20: Tóc sau (LUÔN nằm phía sau thân, áo, tay và váy!) */}
          <g className="chibi-head-back">
            <HairBackLayer hairStyle={merged.hairStyle} hairColor={hairColor} uid={uid} />
          </g>

          {/* Layer 30-50: Body legs + Pants + Shoes */}
          <LegsAndPantsLayer
            pantsId={merged.pants}
            skirtId={merged.skirt}
            dressId={merged.dress}
            shoesId={merged.shoes}
            skinTone={skinTone}
            catalogMap={catalogMap}
          />

          {/* Layer 55-70: Arms + Shirt + Skirt/Dress + Jacket (mặc đè độc lập!) + Straps + Torso Accessory */}
          <g className="chibi-torso">
            <ArmsLayer
              shirtId={merged.shirt}
              jacketId={merged.jacket}
              dressId={merged.dress}
              skinTone={skinTone}
              catalogMap={catalogMap}
            />
            <ShirtAndSkirtLayer
              shirtId={merged.shirt}
              skirtId={merged.skirt}
              dressId={merged.dress}
              skinTone={skinTone}
              catalogMap={catalogMap}
            />
            <JacketLayer jacketId={merged.jacket} catalogMap={catalogMap} />
            <BackpackStrapsOverlay itemId={merged.backpack} catalogMap={catalogMap} />
            {torsoAccessories.includes(merged.accessory) && (
              <AccessoryLayer itemId={merged.accessory} catalogMap={catalogMap} />
            )}
          </g>

          {/* Layer 80-130: Face + Eyebrows + Eyes + Mouth + HairFront + Glasses + Hat + Head Accessory */}
          <g className="chibi-head">

            <circle cx="77" cy="162" r="15.5" fill={`url(#${face3dId})`} stroke={INK} strokeWidth="3.2" />
            <path d="M74 157 C79 158, 80 165, 75 167" fill="none" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
            <circle cx="243" cy="162" r="15.5" fill={`url(#${face3dId})`} stroke={INK} strokeWidth="3.2" />
            <path d="M246 157 C241 158, 240 165, 245 167" fill="none" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />

            <path
              d="M80 140 C80 82, 114 62, 160 62 C206 62, 240 82, 240 140 C240 194, 206 218, 160 218 C114 218, 80 194, 80 140 Z"
              fill={`url(#${face3dId})`}
              stroke={INK}
              strokeWidth="3.4"
            />
            <ellipse cx="145" cy="108" rx="34" ry="12" fill="#FFFFFF" opacity="0.22" />
            <path d="M126 208 Q160 217 194 208" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.32" />

            <FaceExpressionLayer
              eyeStyle={merged.eyeStyle}
              eyebrowStyle={merged.eyebrowStyle}
              mouthStyle={merged.mouthStyle}
              hairColor={hairColor}
              animation={animation}
              eyeOffset={eyeOffset}
              blinking={blinking}
              hovered={hovered}
              uid={uid}
            />

            <HairFrontLayer hairStyle={merged.hairStyle} hairColor={hairColor} catalogMap={catalogMap} uid={uid} />
            <GlassesLayer itemId={merged.glasses} catalogMap={catalogMap} />
            <HatLayer itemId={merged.hat} catalogMap={catalogMap} />
            {headAccessories.includes(merged.accessory) && (
              <AccessoryLayer itemId={merged.accessory} catalogMap={catalogMap} />
            )}
          </g>

          {interactive && (
            <g className="chibi-hitboxes" fill="transparent" stroke="none">
              <ellipse className="chibi-hitbox" cx="160" cy="86" rx="74" ry="40" onClick={triggerZone('head')}>
                <title>Xoa đầu nhân vật</title>
              </ellipse>
              <ellipse className="chibi-hitbox" cx="160" cy="164" rx="70" ry="48" onClick={triggerZone('face')}>
                <title>Chọc má nhân vật</title>
              </ellipse>
              <rect className="chibi-hitbox" x="122" y="220" width="76" height="92" rx="20" onClick={triggerZone('belly')}>
                <title>Cù bụng nhân vật</title>
              </rect>
              <circle className="chibi-hitbox" cx="97" cy="286" r="24" onClick={triggerZone('hand')}>
                <title>Đập tay với nhân vật</title>
              </circle>
              <circle className="chibi-hitbox" cx="223" cy="286" r="24" onClick={triggerZone('hand')}>
                <title>Đập tay với nhân vật</title>
              </circle>
              <rect className="chibi-hitbox" x="108" y="330" width="104" height="44" rx="18" onClick={triggerZone('feet')}>
                <title>Chạm giày để nhân vật nhảy lên</title>
              </rect>
            </g>
          )}
        </g>

        <EffectsLayer animation={animation} />
      </svg>
    </div>
  );
}
