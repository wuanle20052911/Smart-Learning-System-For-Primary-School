const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../src/services/christmasMusicBox.js');

test('tần số nốt nhạc đúng chuẩn A4 = 440Hz', async () => {
  const { noteFrequency } = await load();
  assert.equal(noteFrequency('A4'), 440);
  assert.ok(Math.abs(noteFrequency('C4') - 261.63) < 0.01);
  assert.ok(Math.abs(noteFrequency('G2') - 98) < 0.01);
  assert.throws(() => noteFrequency('H4'));
});

test('mỗi ô nhịp của Silent Night đủ 6 móc đơn và mọi nốt đều hợp lệ', async () => {
  const { SILENT_NIGHT, buildSchedule, noteFrequency } = await load();
  SILENT_NIGHT.forEach((bar, index) => {
    const length = bar.melody.reduce((sum, [, eighths]) => sum + eighths, 0);
    assert.ok(length === 6 || (length === 0 && index === SILENT_NIGHT.length - 1), `ô nhịp ${index + 1} dài ${length}`);
  });
  const { notes, totalEighths } = buildSchedule();
  assert.equal(totalEighths, SILENT_NIGHT.length * 6);
  for (const item of notes) {
    assert.ok(noteFrequency(item.note) > 0);
    assert.ok(item.at + item.length <= totalEighths);
  }
});
