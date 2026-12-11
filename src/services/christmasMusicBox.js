// Hộp nhạc Giáng sinh không lời, tạo bằng Web Audio (không cần file nhạc).
// Giai điệu "Silent Night" (Franz Gruber, 1818) đã thuộc phạm vi công cộng.

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteFrequency(name) {
  const match = /^([A-G])(#?)(\d)$/.exec(name);
  if (!match) throw new Error(`Nốt nhạc không hợp lệ: ${name}`);
  const semitone = NOTE_INDEX[match[1]] + (match[2] ? 1 : 0) + (Number(match[3]) + 1) * 12;
  return 440 * 2 ** ((semitone - 69) / 12);
}

// Mỗi ô nhịp 6/8: [nốt, số móc đơn]; hợp âm là nốt trầm của ô nhịp.
export const SILENT_NIGHT = [
  { chord: 'C3', melody: [['G4', 3], ['A4', 1], ['G4', 2]] },
  { chord: 'C3', melody: [['E4', 6]] },
  { chord: 'C3', melody: [['G4', 3], ['A4', 1], ['G4', 2]] },
  { chord: 'C3', melody: [['E4', 6]] },
  { chord: 'G2', melody: [['D5', 4], ['D5', 2]] },
  { chord: 'G2', melody: [['B4', 6]] },
  { chord: 'C3', melody: [['C5', 4], ['C5', 2]] },
  { chord: 'C3', melody: [['G4', 6]] },
  { chord: 'F2', melody: [['A4', 4], ['A4', 2]] },
  { chord: 'F2', melody: [['C5', 3], ['B4', 1], ['A4', 2]] },
  { chord: 'C3', melody: [['G4', 3], ['A4', 1], ['G4', 2]] },
  { chord: 'C3', melody: [['E4', 6]] },
  { chord: 'F2', melody: [['A4', 4], ['A4', 2]] },
  { chord: 'F2', melody: [['C5', 3], ['B4', 1], ['A4', 2]] },
  { chord: 'C3', melody: [['G4', 3], ['A4', 1], ['G4', 2]] },
  { chord: 'C3', melody: [['E4', 6]] },
  { chord: 'G2', melody: [['D5', 4], ['D5', 2]] },
  { chord: 'G2', melody: [['F5', 3], ['D5', 1], ['B4', 2]] },
  { chord: 'C3', melody: [['C5', 6]] },
  { chord: 'C3', melody: [['E5', 6]] },
  { chord: 'C3', melody: [['C5', 3], ['G4', 1], ['E4', 2]] },
  { chord: 'G2', melody: [['G4', 3], ['F4', 1], ['D4', 2]] },
  { chord: 'C3', melody: [['C4', 6]] },
  { chord: 'C3', melody: [] }
];

const EIGHTH_SECONDS = 0.34;
const BAR_EIGHTHS = 6;

// Danh sách nốt của cả bài, tính theo móc đơn kể từ đầu bài.
export function buildSchedule(bars = SILENT_NIGHT) {
  const notes = [];
  bars.forEach((bar, index) => {
    const barStart = index * BAR_EIGHTHS;
    notes.push({ at: barStart, note: bar.chord, length: BAR_EIGHTHS, bass: true });
    let offset = 0;
    for (const [note, length] of bar.melody) {
      notes.push({ at: barStart + offset, note, length, bass: false });
      offset += length;
    }
  });
  return { notes, totalEighths: bars.length * BAR_EIGHTHS };
}

export function createMusicBox() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Trình duyệt không hỗ trợ âm thanh.');
  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = 0.25;
  master.connect(context.destination);

  const { notes, totalEighths } = buildSchedule();
  const loopSeconds = totalEighths * EIGHTH_SECONDS;
  let loopStart = null;
  let nextIndex = 0;
  let timer = null;

  const playNote = (frequency, startTime, duration, bass) => {
    const gain = context.createGain();
    const peak = bass ? 0.18 : 0.32;
    const decay = bass ? duration * 0.95 : Math.min(2.4, duration + 1.2);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);
    gain.connect(master);
    // Âm chuông hộp nhạc: sóng sin chính + bồi âm quãng tám nhỏ.
    const partials = bass ? [[1, 1, 'sine']] : [[1, 1, 'sine'], [2, 0.18, 'sine'], [3, 0.05, 'triangle']];
    for (const [ratio, level, type] of partials) {
      const oscillator = context.createOscillator();
      const partialGain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency * ratio;
      partialGain.gain.value = level;
      oscillator.connect(partialGain).connect(gain);
      oscillator.start(startTime);
      oscillator.stop(startTime + decay + 0.05);
    }
  };

  // Lên lịch trước khoảng 1 giây để nhạc không bị ngắt quãng.
  const schedule = () => {
    const horizon = context.currentTime + 1;
    while (true) {
      const item = notes[nextIndex];
      const time = loopStart + item.at * EIGHTH_SECONDS;
      if (time > horizon) break;
      if (time >= context.currentTime - 0.05) {
        playNote(noteFrequency(item.note), time, item.length * EIGHTH_SECONDS, item.bass);
      }
      nextIndex += 1;
      if (nextIndex >= notes.length) {
        nextIndex = 0;
        loopStart += loopSeconds;
      }
    }
  };

  return {
    async play() {
      await context.resume();
      if (context.state !== 'running') throw new Error('Chưa được phép phát âm thanh.');
      if (timer) return;
      if (loopStart === null) loopStart = context.currentTime + 0.1;
      schedule();
      timer = setInterval(schedule, 250);
    },
    pause() {
      clearInterval(timer);
      timer = null;
      context.suspend();
    },
    setVolume(value) {
      master.gain.setTargetAtTime(Math.max(0.0001, value), context.currentTime, 0.05);
    },
    destroy() {
      clearInterval(timer);
      timer = null;
      context.close();
    }
  };
}
