// Hiệu ứng âm thanh dễ thương bằng Web Audio API cho nhân vật (không cần tải file MP3 ngoài).
// Kiến trúc mở rộng được: sau này có thể bổ sung phát file giọng nói thật theo từng biểu cảm.

let audioContext = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext) audioContext = new Ctx();
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

function playTone(ctx, { freq, endFreq, startOffset = 0, duration = 0.14, type = 'sine', gain = 0.08 }) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.018);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const SOUND_PATTERNS = {
  pop: [
    { freq: 440, endFreq: 740, duration: 0.11, type: 'sine', gain: 0.09 }
  ],
  boop: [
    { freq: 520, endFreq: 680, duration: 0.09, type: 'triangle', gain: 0.09 },
    { freq: 680, endFreq: 880, startOffset: 0.08, duration: 0.1, type: 'sine', gain: 0.08 }
  ],
  giggle: [
    { freq: 587, endFreq: 740, duration: 0.09, type: 'sine', gain: 0.08 },
    { freq: 740, endFreq: 988, startOffset: 0.09, duration: 0.1, type: 'sine', gain: 0.08 },
    { freq: 880, endFreq: 1175, startOffset: 0.19, duration: 0.12, type: 'sine', gain: 0.07 }
  ],
  tickle: [
    { freq: 523, endFreq: 659, duration: 0.07, type: 'triangle', gain: 0.08 },
    { freq: 659, endFreq: 784, startOffset: 0.07, duration: 0.07, type: 'triangle', gain: 0.08 },
    { freq: 784, endFreq: 1046, startOffset: 0.14, duration: 0.08, type: 'triangle', gain: 0.08 },
    { freq: 880, endFreq: 1175, startOffset: 0.22, duration: 0.11, type: 'sine', gain: 0.07 }
  ],
  bounce: [
    { freq: 310, endFreq: 690, duration: 0.16, type: 'sine', gain: 0.09 },
    { freq: 520, endFreq: 880, startOffset: 0.14, duration: 0.12, type: 'triangle', gain: 0.07 }
  ],
  happy: [
    { freq: 523, endFreq: 659, duration: 0.1, type: 'sine', gain: 0.08 },
    { freq: 659, endFreq: 784, startOffset: 0.1, duration: 0.14, type: 'sine', gain: 0.08 }
  ],
  excited: [
    { freq: 523, duration: 0.09, type: 'triangle', gain: 0.09 },
    { freq: 659, startOffset: 0.08, duration: 0.09, type: 'triangle', gain: 0.09 },
    { freq: 784, startOffset: 0.16, duration: 0.1, type: 'triangle', gain: 0.09 },
    { freq: 1046, startOffset: 0.25, duration: 0.2, type: 'sine', gain: 0.1 }
  ],
  sad: [
    { freq: 440, endFreq: 370, duration: 0.18, type: 'sine', gain: 0.07 },
    { freq: 370, endFreq: 311, startOffset: 0.17, duration: 0.22, type: 'sine', gain: 0.06 }
  ],
  thinking: [
    { freq: 392, endFreq: 440, duration: 0.13, type: 'sine', gain: 0.06 },
    { freq: 494, endFreq: 523, startOffset: 0.18, duration: 0.16, type: 'sine', gain: 0.06 }
  ],
  wave: [
    { freq: 587, endFreq: 784, duration: 0.12, type: 'sine', gain: 0.08 },
    { freq: 784, endFreq: 659, startOffset: 0.12, duration: 0.13, type: 'sine', gain: 0.07 }
  ],
  dance: [
    { freq: 523, duration: 0.1, type: 'triangle', gain: 0.08 },
    { freq: 659, startOffset: 0.11, duration: 0.1, type: 'triangle', gain: 0.08 },
    { freq: 784, startOffset: 0.22, duration: 0.1, type: 'triangle', gain: 0.08 },
    { freq: 659, startOffset: 0.33, duration: 0.1, type: 'triangle', gain: 0.08 },
    { freq: 1046, startOffset: 0.44, duration: 0.18, type: 'sine', gain: 0.09 }
  ],
  level_up: [
    { freq: 523, duration: 0.1, type: 'triangle', gain: 0.09 },
    { freq: 659, startOffset: 0.09, duration: 0.1, type: 'triangle', gain: 0.09 },
    { freq: 784, startOffset: 0.18, duration: 0.1, type: 'triangle', gain: 0.09 },
    { freq: 1046, startOffset: 0.28, duration: 0.12, type: 'triangle', gain: 0.1 },
    { freq: 1318, startOffset: 0.4, duration: 0.28, type: 'sine', gain: 0.1 }
  ],
  dress_up: [
    { freq: 659, endFreq: 988, duration: 0.1, type: 'sine', gain: 0.08 },
    { freq: 880, endFreq: 1318, startOffset: 0.09, duration: 0.16, type: 'sine', gain: 0.08 }
  ]
};

export function playAvatarSound(soundName, enabled = true) {
  if (!enabled) return;
  const pattern = SOUND_PATTERNS[soundName] || SOUND_PATTERNS.pop;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    pattern.forEach((step) => playTone(ctx, step));
  } catch {
    // Bỏ qua nếu trình duyệt chưa cho phép phát âm thanh.
  }
}
