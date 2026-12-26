import React, { useEffect, useRef, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import ChibiAvatar from './ChibiAvatar.jsx';
import {
  ANIMATION_BY_ID,
  AVATAR_GENDERS,
  computeAvatarLevel,
  getPreviewStorageKey,
  getTouchReaction,
  normalizeAvatarState
} from './avatarConfig.js';
import { STARTER_OWNED_IDS, sanitizeAppearanceForGender, stripUnownedItems } from './avatarCatalog.js';
import { AVATAR_BACKDROPS, getBackdropById, readStoredBackdrop, saveStoredBackdrop } from './avatarBackdrops.js';
import { playAvatarSound } from './avatarSound.js';
import './avatar.css';

function readAvatarPreview(studentId, profileGender) {
  const fallbackGender = profileGender === 'female' ? 'girl' : 'boy';
  try {
    const raw = JSON.parse(localStorage.getItem(getPreviewStorageKey(studentId)) || 'null');
    const normalized = normalizeAvatarState(raw, fallbackGender);
    const clean = stripUnownedItems(
      sanitizeAppearanceForGender(normalized.appearance, normalized.gender),
      AVATAR_GENDERS[normalized.gender].defaultAppearance,
      STARTER_OWNED_IDS
    );
    return { ...normalized, appearance: clean };
  } catch {
    return normalizeAvatarState(null, fallbackGender);
  }
}

export default function AvatarRoomCard({ api, studentId, profileGender, points = 0, isStudying = false, onOpenRoom }) {
  const [avatar, setAvatar] = useState(() => readAvatarPreview(studentId, profileGender));
  const [backdropId, setBackdropId] = useState(() => readStoredBackdrop(studentId));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [coins, setCoins] = useState(0);
  const [animation, setAnimation] = useState('idle');
  const [bubble, setBubble] = useState('Chạm vào tớ hoặc vào phòng chơi nhé!');
  const resetTimerRef = useRef(null);

  useEffect(() => {
    setBackdropId(readStoredBackdrop(studentId));
  }, [studentId]);

  const handleSelectBackdrop = (nextId) => {
    const saved = saveStoredBackdrop(studentId, nextId);
    setBackdropId(saved);
    setPickerOpen(false);
    setBubble(`Đã đổi sang phông nền ${getBackdropById(saved).name}!`);
  };

  useEffect(() => {
    setAvatar(readAvatarPreview(studentId, profileGender));
    if (!api) return undefined;
    let active = true;
    api('/api/avatar/state')
      .then((data) => {
        if (!active) return;
        setCoins(Number(data?.wallet?.balance) || 0);
        if (data?.avatar) {
          const normalized = normalizeAvatarState(
            { name: data.avatar.name, gender: data.avatar.gender, appearance: data.avatar.appearance },
            profileGender === 'female' ? 'girl' : 'boy'
          );
          setAvatar(normalized);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [api, studentId, profileGender]);

  useEffect(() => {
    if (isStudying && animation === 'idle') {
      setAnimation('thinking');
      setBubble('Đang suy nghĩ cùng bạn nè, cố lên!');
    } else if (!isStudying && animation === 'thinking') {
      setAnimation('idle');
      setBubble('Tuyệt lắm! Nghỉ một chút rồi chơi với tớ nhé!');
    }
  }, [isStudying, animation]);

  useEffect(() => () => window.clearTimeout(resetTimerRef.current), []);

  const handleInteract = (zoneId) => {
    const reaction = getTouchReaction(zoneId);
    const meta = ANIMATION_BY_ID[reaction.animation];
    setAnimation(reaction.animation);
    setBubble(reaction.message);
    playAvatarSound(reaction.sound, true);
    window.clearTimeout(resetTimerRef.current);
    if (meta && !meta.loop) {
      resetTimerRef.current = window.setTimeout(() => {
        setAnimation(isStudying ? 'thinking' : 'idle');
      }, meta.durationMs || 2200);
    }
  };

  const levelInfo = computeAvatarLevel(points);

  return (
    <section className="student-buddy-card christmas-frame" aria-label="Bạn đồng hành của em">
      <div className="student-buddy-head">
        <h2><SystemIcon name="star" className="avatar-ui-icon" /> {avatar.name}</h2>
        <span className="student-buddy-level">Cấp {levelInfo.level} · <SystemIcon name="star" className="avatar-ui-icon-tiny" /> {coins}</span>
      </div>
      <div className={`student-buddy-stage avatar-bg-${backdropId}`}>
        <div className="avatar-bg-picker-wrap">
          <button
            type="button"
            className="avatar-bg-toggle"
            onClick={() => setPickerOpen((open) => !open)}
            aria-expanded={pickerOpen}
            title="Đổi phông nền nhân vật"
          >
            <span>{getBackdropById(backdropId).icon}</span>
            <small>Đổi nền</small>
          </button>
          {pickerOpen && (
            <div className="avatar-bg-popover" role="listbox" aria-label="Chọn phông nền">
              {AVATAR_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  className={`avatar-bg-option${backdropId === bg.id ? ' is-selected' : ''}`}
                  onClick={() => handleSelectBackdrop(bg.id)}
                  title={bg.name}
                >
                  <i style={{ background: bg.swatch }}>{bg.icon}</i>
                  <span>{bg.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <ChibiAvatar
          appearance={avatar.appearance}
          animation={animation}
          size="sm"
          interactive
          onInteract={handleInteract}
          label={`Bạn đồng hành ${avatar.name}`}
        />
      </div>
      <p className="student-buddy-bubble" role="status">{bubble}</p>
      <button className="student-buddy-cta" type="button" onClick={onOpenRoom}>
        <SystemIcon name="teacher-home" className="avatar-ui-icon-sm" /> Vào phòng Bạn Đồng Hành
      </button>
    </section>
  );
}
