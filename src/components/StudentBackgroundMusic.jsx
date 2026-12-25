import React, { useEffect, useRef, useState } from 'react';
import { createMusicBox } from '../services/christmasMusicBox.js';
import './StudentBackgroundMusic.css';

// ===== CHỈNH NHẠC NỀN Ở ĐÂY =====
// Muốn dùng bản nhạc riêng: chép file vào public/audio/ rồi đặt tên file bên dưới,
// ví dụ '/audio/christmas-bgm.mp3'. Để '' thì dùng bản hộp nhạc "Silent Night" có sẵn.
export const MUSIC_FILE = '/audio/christmas-bgm.mp3';
// Âm lượng mặc định, từ 0 (tắt tiếng) đến 1 (to nhất).
export const DEFAULT_VOLUME = 0.25;
// Các trang học sinh có nhạc nền (trang trò chơi có âm thanh riêng nên không phát).
export const MUSIC_PATHS = ['/learn', '/profile', '/history', '/competency', '/leaderboard', '/companion'];
// =================================

const STORAGE_KEY = 'student-bgm';

function readPreference() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      enabled: saved.enabled !== false,
      volume: typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : DEFAULT_VOLUME
    };
  } catch {
    return { enabled: true, volume: DEFAULT_VOLUME };
  }
}

function createPlayer() {
  if (!MUSIC_FILE) return createMusicBox();
  const audio = new Audio(MUSIC_FILE);
  audio.loop = true;
  audio.preload = 'none';
  return {
    play: () => audio.play(),
    pause: () => audio.pause(),
    setVolume: (value) => { audio.volume = value; },
    destroy: () => { audio.pause(); audio.src = ''; }
  };
}

export default function StudentBackgroundMusic({ active }) {
  const [preference, setPreference] = useState(readPreference);
  const [playing, setPlaying] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const playerRef = useRef(null);

  const player = () => {
    if (!playerRef.current) playerRef.current = createPlayer();
    return playerRef.current;
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preference));
    playerRef.current?.setVolume(preference.volume);
  }, [preference]);

  // Trình duyệt chỉ cho phát âm thanh sau khi người dùng bấm hoặc gõ phím lần đầu.
  useEffect(() => {
    if (!active || !preference.enabled) {
      playerRef.current?.pause();
      setPlaying(false);
      return undefined;
    }
    let cancelled = false;
    const start = async () => {
      if (cancelled || document.hidden) return;
      try {
        const current = player();
        current.setVolume(preference.volume);
        await current.play();
        if (!cancelled) setPlaying(true);
      } catch {
        // Chưa được phép phát: chờ lần bấm tiếp theo.
      }
    };
    const onFirstInteraction = () => { start(); };
    const onVisibility = () => {
      if (document.hidden) { playerRef.current?.pause(); setPlaying(false); } else start();
    };
    start();
    window.addEventListener('pointerdown', onFirstInteraction);
    window.addEventListener('keydown', onFirstInteraction);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active, preference.enabled]);

  useEffect(() => () => playerRef.current?.destroy(), []);

  if (!active) return null;

  const toggle = (event) => {
    event.stopPropagation();
    setPreference((current) => ({ ...current, enabled: !current.enabled }));
  };

  return <div className={`student-bgm${playing ? ' is-playing' : ''}`} onPointerDown={(event) => event.stopPropagation()}>
    <button
      type="button"
      className="student-bgm-toggle"
      onClick={toggle}
      aria-pressed={preference.enabled}
      aria-label={preference.enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
      title={preference.enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
    >
      <span aria-hidden="true">{preference.enabled ? '♫' : '♪'}</span>
      {!preference.enabled && <i aria-hidden="true" />}
    </button>
    {preference.enabled && <button type="button" className="student-bgm-volume-toggle" onClick={() => setShowVolume((value) => !value)} aria-expanded={showVolume} aria-label="Chỉnh âm lượng nhạc nền" title="Âm lượng">
      {Math.round(preference.volume * 100)}%
    </button>}
    {preference.enabled && showVolume && <input
      className="student-bgm-volume"
      type="range"
      min="0"
      max="1"
      step="0.05"
      value={preference.volume}
      onChange={(event) => setPreference((current) => ({ ...current, volume: Number(event.target.value) }))}
      aria-label="Âm lượng nhạc nền"
    />}
  </div>;
}
