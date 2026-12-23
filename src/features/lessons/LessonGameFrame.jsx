import React, { useEffect, useRef } from 'react';

// Mở game HTML trong khung toàn màn hình ngay trên trang bài học. Game trong khung mượn giọng đọc
// của trang này (xem public/games/lesson-game-frame.js) nên Trạng Tí nói được ngay khi mở.
export default function LessonGameFrame({ game, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const close = () => {
      // Giọng đọc chạy trên trang này, nên phải tự dừng khi đóng game.
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      onClose();
    };
    const onMessage = (event) => {
      if (event.origin === window.location.origin && event.data?.type === 'lesson-game:close') close();
    };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current = close;
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [onClose]);

  return <div className="lesson-game-frame" role="dialog" aria-modal="true" aria-label={game.title}>
    <header className="lesson-game-frame-bar">
      <span aria-hidden="true">{game.icon}</span>
      <strong>{game.title}</strong>
      <button type="button" onClick={() => closeRef.current?.()} aria-label="Đóng trò chơi">✕ Đóng</button>
    </header>
    <iframe
      src={game.href}
      title={game.title}
      allow="autoplay; fullscreen"
    />
  </div>;
}
