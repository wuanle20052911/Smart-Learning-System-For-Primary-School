const test = require('node:test');
const assert = require('node:assert/strict');
const { GAME_TYPES } = require('../services/gameAssignments');
const {
  VERSION,
  validateInput,
  buildResponseSchema,
  sanitizeCandidates,
  generateGame
} = require('../services/gameGeneration');

test('validateInput accepts valid game generation payloads and rejects invalid ones', () => {
  const valid = validateInput({
    gameType: 'match-up',
    material: '1 tấn = 1000 kg, 1 tạ = 100 kg, 1 yến = 10 kg.',
    count: 4,
    grade: '4',
    difficulty: 'balanced',
    instructions: 'Tập trung vào đổi đơn vị khối lượng',
    sourceTitle: 'Đơn vị đo khối lượng'
  });
  assert.equal(valid.gameType, 'match-up');
  assert.equal(valid.count, 4);
  assert.equal(valid.grade, '4');

  assert.throws(() => validateInput({ gameType: 'unknown', material: 'Nội dung học tập dài hơn 10 ký tự', count: 3 }), /Mẫu trò chơi không hợp lệ/);
  assert.throws(() => validateInput({ gameType: 'quiz', material: 'ngắn', count: 3 }), /ít nhất 10 kí tự/);
  assert.throws(() => validateInput({ gameType: 'group-sort', material: 'Số chẵn chia hết cho 2, số lẻ không chia hết cho 2.', count: 2 }), /từ 4 đến 15/);
  assert.throws(() => validateInput({ gameType: 'quiz', material: 'Phép cộng hai phân số cùng mẫu số.', count: 3, grade: '9' }), /Khối lớp không hợp lệ/);
});

test('buildResponseSchema produces valid JSON schemas for all 14 game types', () => {
  for (const gameType of GAME_TYPES) {
    const schema = buildResponseSchema(gameType, 5);
    assert.equal(schema.type, 'object');
    assert.ok(schema.properties.items, `Missing items schema for ${gameType}`);
  }
});

test('sanitizeCandidates validates and filters items across diverse game formats', () => {
  // Choice game rejects wrong arithmetic while keeping valid math
  const quiz = sanitizeCandidates('quiz', {
    items: [
      { question: 'Tính 12 + 8', options: ['18', '20', '22', '24'], answer: 0, explanation: 'Sai' },
      { question: 'Tính 15 + 5', options: ['18', '20', '22', '24'], answer: 1, explanation: '15 + 5 = 20.' }
    ]
  }, 2);
  assert.equal(quiz.items.length, 1);
  assert.equal(quiz.items[0].question, 'Tính 15 + 5');

  // Group sort returns normalized items + groups
  const groupSort = sanitizeCandidates('group-sort', {
    groups: ['Số chẵn', 'Số lẻ'],
    items: [
      { question: '12', answer: 0 },
      { question: '15', answer: 1 },
      { question: '24', answer: 0 },
      { question: '31', answer: 1 }
    ]
  }, 4);
  assert.deepEqual(groupSort.groups, ['Số chẵn', 'Số lẻ']);
  assert.equal(groupSort.items.length, 4);

  // Match-up drops duplicate answers
  const matchUp = sanitizeCandidates('match-up', {
    items: [
      { question: '1 tấn', answer: '1 000 kg' },
      { question: '10 tạ', answer: '1 000 kg' },
      { question: '1 tạ', answer: '100 kg' },
      { question: '1 yến', answer: '10 kg' }
    ]
  }, 4);
  assert.equal(matchUp.items.length, 3);

  // Cloze keeps valid blanks & distractors
  const cloze = sanitizeCandidates('cloze', {
    items: [
      { question: '2 giờ = ___ phút', answer: ['120'], options: ['60', '100'] }
    ]
  }, 2);
  assert.equal(cloze.items.length, 1);
  assert.deepEqual(cloze.items[0].answer, ['120']);

  // Detective pattern enforces integer sequence with one ?
  const pattern = sanitizeCandidates('detective-pattern', {
    items: [
      { question: '2, 4, 6, 8, ?', options: ['9', '10', '11', '12'], answer: 1, explanation: 'Tăng thêm 2.' },
      { question: 'a, b, c, ?', options: ['1', '2', '3', '4'], answer: 0, explanation: 'Không hợp lệ' }
    ]
  }, 2);
  assert.equal(pattern.items.length, 1);
  assert.equal(pattern.items[0].answer, 1);
});

test('generateGame calls Gemini API, records usage, and returns normalized game items', async () => {
  const usageEvents = [];
  const mockResponse = {
    candidates: [{
      finishReason: 'STOP',
      content: {
        parts: [{
          text: JSON.stringify({
            items: [
              { question: '1 tấn', answer: '1 000 kg' },
              { question: '1 tạ', answer: '100 kg' },
              { question: '1 yến', answer: '10 kg' }
            ]
          })
        }]
      }
    }],
    usageMetadata: { promptTokenCount: 250, candidatesTokenCount: 120 }
  };

  const result = await generateGame(
    validateInput({
      gameType: 'match-up',
      material: 'Bảng đơn vị đo khối lượng lớp 4: tấn, tạ, yến, kg.',
      count: 3,
      grade: '4',
      difficulty: 'basic'
    }),
    {
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      fetchImpl: async (url, init) => {
        assert.match(url, /gemini-3\.5-flash-lite:generateContent/);
        assert.equal(init.headers['x-goog-api-key'], 'test-key');
        return { ok: true, status: 200, json: async () => mockResponse };
      },
      onUsage: (event) => usageEvents.push(event)
    }
  );

  assert.equal(result.gameType, 'match-up');
  assert.equal(result.items.length, 3);
  assert.equal(result.partial, false);
  assert.equal(result.promptVersion, VERSION);
  assert.equal(usageEvents.at(-1).promptTokens, 250);
  assert.equal(usageEvents.at(-1).completionTokens, 120);
});

test('generateGame fails cleanly when GEMINI_API_KEY is missing', async () => {
  await assert.rejects(
    () => generateGame(
      validateInput({
        gameType: 'quiz',
        material: 'Cộng hai số tự nhiên trong phạm vi 1000.',
        count: 2
      }),
      { apiKey: '' }
    ),
    /GEMINI_API_KEY/
  );
});
