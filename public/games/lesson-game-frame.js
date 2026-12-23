// Dùng khi game được mở trong khung (iframe) ngay trong trang bài học.
//
// Trình duyệt chỉ cho một trang phát giọng đọc sau khi người dùng đã bấm vào chính trang đó.
// Game trong khung là trang mới nên bị chặn, còn trang bài học thì bé đã bấm "Chơi" rồi. Vì vậy
// khi chạy trong khung, game mượn bộ đọc (speechSynthesis) của trang bài học để Trạng Tí nói ngay.
// Mở game riêng ở tab khác thì script này không làm gì, game tự đọc như cũ.
//
// Script phải được nạp TRƯỚC code của game.
(function () {
  window.LESSON_GAME_SPEECH_READY = false;
  let host;
  try {
    host = window.parent;
    // Chỉ dùng khi chạy trong khung cùng nguồn (đọc document sẽ báo lỗi nếu khác nguồn).
    if (host === window || !host.document || !host.speechSynthesis || !host.SpeechSynthesisUtterance) return;
  } catch (e) {
    return;
  }

  const synth = host.speechSynthesis;
  let voicesHandler = null;
  // Bọc lại để game gán onvoiceschanged mà không ghi đè trình xử lý của trang bài học.
  const borrowed = {
    speak: (utterance) => synth.speak(utterance),
    cancel: () => synth.cancel(),
    pause: () => synth.pause(),
    resume: () => synth.resume(),
    getVoices: () => synth.getVoices(),
    get speaking() { return synth.speaking; },
    get pending() { return synth.pending; },
    get paused() { return synth.paused; },
    get onvoiceschanged() { return voicesHandler; },
    set onvoiceschanged(handler) {
      if (voicesHandler) synth.removeEventListener('voiceschanged', voicesHandler);
      voicesHandler = typeof handler === 'function' ? handler : null;
      if (voicesHandler) synth.addEventListener('voiceschanged', voicesHandler);
    },
    addEventListener: (...args) => synth.addEventListener(...args),
    removeEventListener: (...args) => synth.removeEventListener(...args)
  };

  try {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => borrowed });
    window.SpeechSynthesisUtterance = host.SpeechSynthesisUtterance;
  } catch (e) {
    return;
  }

  const activation = host.navigator.userActivation;
  window.LESSON_GAME_SPEECH_READY = activation ? activation.hasBeenActive : true;

  // Đóng khung thì dừng giọng đọc, tránh Trạng Tí nói tiếp khi game đã tắt.
  window.addEventListener('pagehide', () => {
    borrowed.onvoiceschanged = null;
    synth.cancel();
  });

  // Nút "Quay lại bài học" trong game: đóng khung thay vì mở cả ứng dụng bên trong khung.
  document.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.target === '_blank') return;
    const url = new URL(link.href, window.location.href);
    if (url.origin === window.location.origin && url.pathname.startsWith('/public/games/')) return;
    event.preventDefault();
    host.postMessage({ type: 'lesson-game:close' }, window.location.origin);
  }, true);
}());
