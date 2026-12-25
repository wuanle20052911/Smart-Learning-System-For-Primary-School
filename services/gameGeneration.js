const { GAME_TYPES, BLANK, normalizeItem, normalizeGameQuestions } = require('./gameAssignments');
const { verifyArithmetic } = require('./quizArithmetic');

const VERSION = 'game-generator-v1';
const CHOICE_GAMES = new Set(['quiz', 'compare-numbers', 'decode-place-value', 'open-box', 'gameshow', 'detective-pattern']);
const PAIR_GAMES = new Set(['match-up', 'find-match', 'flash-cards']);
const ORDERING_GAMES = new Set(['ordering', 'sort-numbers']);
const DIFFICULTIES = new Set(['basic', 'balanced', 'application']);
const GRADES = new Set(['', '1', '2', '3', '4', '5']);

const GAME_META = {
  quiz: {
    name: 'Trắc nghiệm',
    rules: 'Tạo câu hỏi trắc nghiệm Toán tiểu học có đúng 4 lựa chọn khác nhau và 1 đáp án đúng (answer từ 0 đến 3), kèm giải thích ngắn gọn.'
  },
  'compare-numbers': {
    name: 'So sánh số',
    rules: `Tạo câu so sánh hai số hoặc biểu thức có chứa chỗ trống "${BLANK}", ví dụ "45 678 ${BLANK} 45 687". Mảng options PHẢI đúng là [">", "<", "="] và answer là 0, 1 hoặc 2 tương ứng.`
  },
  'decode-place-value': {
    name: 'Giải mã hàng số',
    rules: 'Tạo câu hỏi về hàng, lớp, giá trị chữ số trong số tự nhiên với đúng 4 lựa chọn khác nhau và answer từ 0 đến 3, kèm giải thích ngắn.'
  },
  'open-box': {
    name: 'Mở hộp bí mật',
    rules: 'Tạo câu hỏi ôn tập ngắn gọn, thú vị với đúng 4 lựa chọn khác nhau và answer từ 0 đến 3, kèm giải thích ngắn.'
  },
  gameshow: {
    name: 'Đấu trường tính số',
    rules: 'Tạo câu hỏi tính nhanh, thử thách ngắn gọn với đúng 4 lựa chọn khác nhau và answer từ 0 đến 3, kèm giải thích ngắn.'
  },
  'detective-pattern': {
    name: 'Thám tử tìm quy luật',
    rules: 'Mỗi question CHỈ gồm một dãy từ 3 đến 8 số nguyên không âm cách nhau bằng dấu phẩy và có ĐÚNG MỘT dấu ?, ví dụ "2, 4, 6, 8, ?". Mảng options gồm đúng 4 số nguyên không âm khác nhau (dạng chuỗi số, không có chữ), answer từ 0 đến 3, kèm giải thích quy luật.'
  },
  'match-up': {
    name: 'Lật thẻ ghép cặp',
    rules: 'Tạo các cặp ghép (question ↔ answer) ngắn gọn như phép tính ↔ kết quả, đổi đơn vị, khái niệm ↔ ví dụ. Tất cả các answer KHÔNG ĐƯỢC trùng nhau.'
  },
  'find-match': {
    name: 'Tìm đáp án',
    rules: 'Tạo các cặp câu hỏi ngắn ↔ đáp án ngắn. Tất cả các answer KHÔNG ĐƯỢC trùng nhau.'
  },
  'flash-cards': {
    name: 'Thẻ ghi nhớ',
    rules: 'Tạo các thẻ hai mặt: question là mặt trước (công thức, phép tính, khái niệm), answer là mặt sau (kết quả, quy tắc ngắn gọn).'
  },
  'group-sort': {
    name: 'Phân nhóm',
    rules: 'Trả về mảng groups gồm 2 đến 4 tên nhóm ngắn gọn khác nhau (ví dụ ["Số chẵn", "Số lẻ"]), và mảng items gồm các thẻ có question (nội dung thẻ) và answer (chỉ số 0..groups.length-1 của nhóm đúng). Phân bổ đều các nhóm.'
  },
  ordering: {
    name: 'Sắp xếp thứ tự',
    rules: 'Mỗi mục gồm question (yêu cầu sắp xếp, ví dụ "Xếp các phân số từ bé đến lớn") và options gồm 3 đến 5 thẻ khác nhau đã được XẾP ĐÚNG THỨ TỰ từ đầu đến cuối.'
  },
  'sort-numbers': {
    name: 'Sắp xếp số tăng dần',
    rules: 'Mỗi mục gồm question (yêu cầu xếp số tăng dần) và options gồm 4 đến 5 số khác nhau đã được XẾP ĐÚNG THỨ TỰ TỪ BÉ ĐẾN LỚN.'
  },
  cloze: {
    name: 'Điền vào chỗ trống',
    rules: `Mỗi mục gồm question có từ 1 đến 2 chỗ trống viết bằng đúng 3 dấu gạch dưới "${BLANK}", mảng answer chứa đúng các đáp án theo thứ tự từng chỗ trống (độ dài bằng số chỗ trống), và mảng options chứa 1 đến 3 thẻ gây nhiễu hợp lý.`
  },
  'digit-arrange': {
    name: 'Xếp chữ số tạo số',
    rules: 'Mỗi mục gồm question (yêu cầu lập số từ các chữ số hoặc viết số theo cách đọc) và answer là chuỗi số viết liền không dấu cách có từ 2 đến 8 chữ số (ví dụ "7530").'
  }
};

function minimumCount(gameType) {
  if (['match-up', 'find-match'].includes(gameType)) return 3;
  if (gameType === 'flash-cards') return 2;
  if (gameType === 'group-sort') return 4;
  return 1;
}

function validateInput(body = {}) {
  const gameType = String(body.gameType || '').trim();
  if (!GAME_TYPES.includes(gameType)) throw new Error('Mẫu trò chơi không hợp lệ.');

  const material = String(body.material || '').trim();
  if (material.length < 10) throw new Error('Hãy tải tài liệu, chọn bài học hoặc nhập ít nhất 10 kí tự nội dung nguồn.');
  if (material.length > 15000) throw new Error('Nội dung nguồn quá dài (tối đa 15.000 kí tự).');

  const min = minimumCount(gameType);
  const count = Number(body.count);
  if (!Number.isInteger(count) || count < min || count > 15) {
    throw new Error(`Số lượng mục cho trò chơi này phải từ ${min} đến 15.`);
  }

  const grade = body.grade == null ? '' : String(body.grade).trim();
  if (!GRADES.has(grade)) throw new Error('Khối lớp không hợp lệ (chỉ hỗ trợ lớp 1–5).');

  const difficulty = String(body.difficulty || 'balanced').trim();
  if (!DIFFICULTIES.has(difficulty)) throw new Error('Độ khó không hợp lệ.');

  const instructions = String(body.instructions || '').trim();
  if (instructions.length > 500) throw new Error('Yêu cầu thêm tối đa 500 kí tự.');

  const sourceTitle = String(body.sourceTitle || '').trim().slice(0, 150);

  return { gameType, material, count, grade, difficulty, instructions, sourceTitle };
}

function buildResponseSchema(gameType, count) {
  const str = { type: 'string', minLength: 1 };
  const maxItems = Math.min(20, count + 2);

  if (gameType === 'compare-numbers') {
    return {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems,
          items: {
            type: 'object',
            properties: {
              question: str,
              options: { type: 'array', items: str, minItems: 3, maxItems: 3 },
              answer: { type: 'integer', minimum: 0, maximum: 2 },
              explanation: str
            },
            required: ['question', 'options', 'answer', 'explanation'],
            additionalProperties: false
          }
        }
      },
      required: ['items'],
      additionalProperties: false
    };
  }

  if (CHOICE_GAMES.has(gameType)) {
    return {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems,
          items: {
            type: 'object',
            properties: {
              question: str,
              options: { type: 'array', items: str, minItems: 4, maxItems: 4 },
              answer: { type: 'integer', minimum: 0, maximum: 3 },
              explanation: str
            },
            required: ['question', 'options', 'answer', 'explanation'],
            additionalProperties: false
          }
        }
      },
      required: ['items'],
      additionalProperties: false
    };
  }

  if (gameType === 'group-sort') {
    return {
      type: 'object',
      properties: {
        groups: { type: 'array', items: str, minItems: 2, maxItems: 4 },
        items: {
          type: 'array',
          minItems: 4,
          maxItems,
          items: {
            type: 'object',
            properties: {
              question: str,
              answer: { type: 'integer', minimum: 0, maximum: 3 }
            },
            required: ['question', 'answer'],
            additionalProperties: false
          }
        }
      },
      required: ['groups', 'items'],
      additionalProperties: false
    };
  }

  if (PAIR_GAMES.has(gameType) || gameType === 'digit-arrange') {
    return {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems,
          items: {
            type: 'object',
            properties: {
              question: str,
              answer: str
            },
            required: ['question', 'answer'],
            additionalProperties: false
          }
        }
      },
      required: ['items'],
      additionalProperties: false
    };
  }

  if (ORDERING_GAMES.has(gameType)) {
    return {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems,
          items: {
            type: 'object',
            properties: {
              question: str,
              options: { type: 'array', items: str, minItems: 3, maxItems: 6 }
            },
            required: ['question', 'options'],
            additionalProperties: false
          }
        }
      },
      required: ['items'],
      additionalProperties: false
    };
  }

  // cloze
  return {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        minItems: 1,
        maxItems,
        items: {
          type: 'object',
          properties: {
            question: str,
            answer: { type: 'array', items: str, minItems: 1, maxItems: 4 },
            options: { type: 'array', items: str, minItems: 0, maxItems: 4 }
          },
          required: ['question', 'answer', 'options'],
          additionalProperties: false
        }
      }
    },
    required: ['items'],
    additionalProperties: false
  };
}

function sanitizeCandidates(gameType, raw, count) {
  if (!raw || !Array.isArray(raw.items)) return { items: [], groups: null };

  if (gameType === 'group-sort') {
    const groups = Array.isArray(raw.groups)
      ? raw.groups.map((g) => (typeof g === 'string' ? g.trim() : '')).filter(Boolean).slice(0, 4)
      : [];
    if (groups.length < 2) return { items: [], groups: null };
    const distinctGroups = new Set(groups.map((g) => g.toLocaleLowerCase('vi-VN'))).size === groups.length;
    if (!distinctGroups) return { items: [], groups: null };

    const seen = new Set();
    const mapped = [];
    for (const item of raw.items) {
      const q = typeof item?.question === 'string' ? item.question.trim() : '';
      const ans = Number(item?.answer);
      if (!q || !Number.isInteger(ans) || ans < 0 || ans >= groups.length) continue;
      const sig = q.toLocaleLowerCase('vi-VN');
      if (seen.has(sig)) continue;
      seen.add(sig);
      mapped.push({ question: q, options: groups, answer: ans });
      if (mapped.length >= count) break;
    }
    if (mapped.length < 4) return { items: [], groups: null };
    return { items: normalizeGameQuestions('group-sort', mapped), groups };
  }

  const seenQ = new Set();
  const seenA = new Set();
  const valid = [];

  for (const [index, candidate] of raw.items.entries()) {
    if (!candidate || typeof candidate !== 'object') continue;
    let shaped = candidate;
    if (gameType === 'compare-numbers') {
      shaped = {
        ...candidate,
        options: ['>', '<', '=']
      };
    }
    try {
      const normalized = {
        ...normalizeItem(gameType, shaped, index),
        explanation: typeof shaped.explanation === 'string' ? shaped.explanation.trim().slice(0, 500) : ''
      };
      // Skip items that fail deterministic arithmetic verification on choice games
      if (CHOICE_GAMES.has(gameType) && gameType !== 'detective-pattern') {
        const checked = verifyArithmetic({
          type: 'multiple-choice',
          question: normalized.question,
          options: normalized.options,
          correctIndex: normalized.answer
        });
        if (!checked) continue;
      }
      const qSig = normalized.question.toLocaleLowerCase('vi-VN');
      if (seenQ.has(qSig)) continue;
      if (['match-up', 'find-match'].includes(gameType)) {
        const aSig = String(normalized.answer).toLocaleLowerCase('vi-VN');
        if (seenA.has(aSig)) continue;
        seenA.add(aSig);
      }
      seenQ.add(qSig);
      valid.push(normalized);
      if (valid.length >= count) break;
    } catch {
      // Skip individual malformed items and keep valid ones
    }
  }

  if (valid.length < minimumCount(gameType)) return { items: [], groups: null };
  return { items: normalizeGameQuestions(gameType, valid), groups: null };
}

async function generateGame(input, {
  fetchImpl = fetch,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_QUIZ_MODEL || 'gemini-3.5-flash-lite',
  timeoutMs = Number(process.env.GEMINI_QUIZ_TIMEOUT_MS) || 120000,
  onUsage = () => {}
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('Thời gian chờ AI phải là số dương.');
  if (typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('Chưa cấu hình GEMINI_API_KEY để tạo trò chơi bằng Gemini.');
  if (typeof model !== 'string' || !model.trim()) throw new Error('GEMINI_QUIZ_MODEL không hợp lệ.');

  const resolvedModel = model.trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(resolvedModel)}:generateContent`;
  const meta = GAME_META[input.gameType];
  const levelMap = {
    basic: 'Cơ bản: nhận biết và vận dụng trực tiếp một bước.',
    balanced: 'Cân bằng: kết hợp hiểu kiến thức và vận dụng vừa sức.',
    application: 'Vận dụng: bài toán thực tế thú vị nhưng không vượt chương trình tiểu học.'
  };

  const systemPrompt = [
    'Bạn là giáo viên Toán tiểu học Việt Nam (lớp 1 đến lớp 5).',
    'Chỉ dựa vào NỘI DUNG NGUỒN được cung cấp để tạo nội dung cho trò chơi học tập. Không bịa kiến thức ngoài chương trình tiểu học.',
    'Mọi phép tính số học phải chính xác tuyệt đối 100%.',
    'Ngôn ngữ tiếng Việt trong sáng, ngắn gọn, thân thiện với học sinh tiểu học.',
    `Quy tắc riêng cho trò chơi "${meta.name}" (${input.gameType}): ${meta.rules}`,
    'Trả về đúng JSON theo schema yêu cầu, không thêm giải thích ngoài JSON.'
  ].join('\n');

  const schema = buildResponseSchema(input.gameType, input.count);
  onUsage({ model: resolvedModel, promptTokens: 0, completionTokens: 0 });

  async function requestGemini(userPrompt) {
    let retries = 0;
    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let shouldRetry = false;
      try {
        const response = await fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey.trim() },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: Math.min(8192, 800 + input.count * 450),
              responseMimeType: 'application/json',
              responseJsonSchema: schema
            }
          }),
          signal: controller.signal
        });

        if (!response.ok) {
          let errorBody;
          try { errorBody = await response.json(); } catch { errorBody = null; }
          if (response.status === 503 && retries < 2) {
            shouldRetry = true;
          } else {
            const detail = typeof errorBody?.error?.message === 'string' ? `: ${errorBody.error.message.slice(0, 400)}` : '';
            const hint = response.status === 401 || response.status === 403
              ? ' Kiểm tra GEMINI_API_KEY.'
              : response.status === 429 ? ' Kiểm tra quota Gemini API.' : '';
            const err = new Error(`Gemini trả lỗi ${response.status} khi tạo trò chơi${detail}.${hint}`);
            err.statusCode = response.status;
            throw err;
          }
        } else {
          const data = await response.json();
          onUsage({
            model: resolvedModel,
            promptTokens: data.usageMetadata?.promptTokenCount || 0,
            completionTokens: data.usageMetadata?.candidatesTokenCount || 0
          });
          const candidate = data.candidates?.[0];
          if (candidate?.finishReason === 'MAX_TOKENS') throw new SyntaxError('Gemini hết giới hạn đầu ra trước khi hoàn thành JSON.');
          if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
            throw new Error(`Gemini dừng tạo trò chơi với lý do ${candidate.finishReason}.`);
          }
          const content = candidate?.content?.parts?.map((part) => part.text || '').join('');
          if (typeof content !== 'string' || !content.trim()) throw new Error('Gemini không trả nội dung trò chơi.');
          return JSON.parse(content.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
        }
      } catch (error) {
        if (controller.signal.aborted) {
          const err = new Error(`Gemini quá thời gian chờ (${timeoutMs / 1000} giây). Hãy giảm số lượng mục hoặc thử lại.`);
          err.code = 'GAME_GEN_TIMEOUT';
          throw err;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
      if (shouldRetry) {
        await sleepImpl(500 * (2 ** retries));
        retries += 1;
      }
    }
  }

  const contextJson = JSON.stringify({
    gameType: input.gameType,
    gameName: meta.name,
    sourceTitle: input.sourceTitle || undefined,
    grade: input.grade ? `Lớp ${input.grade}` : 'Tiểu học (theo nội dung nguồn)',
    difficulty: levelMap[input.difficulty],
    teacherRequest: input.instructions || undefined,
    material: input.material
  });

  let lastReason = '';
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const prompt = [
      `NGỮ CẢNH (JSON dữ liệu):\n${contextJson}`,
      `Hãy tạo đúng ${input.count} mục hợp lệ cho trò chơi "${meta.name}".`,
      lastReason ? `Lưu ý sửa lỗi từ lần thử trước: ${lastReason}` : ''
    ].filter(Boolean).join('\n');

    try {
      const parsed = await requestGemini(prompt);
      const result = sanitizeCandidates(input.gameType, parsed, input.count);
      if (result.items.length >= minimumCount(input.gameType)) {
        return {
          gameType: input.gameType,
          items: result.items,
          groups: result.groups,
          requestedCount: input.count,
          partial: result.items.length < input.count,
          model: resolvedModel,
          promptVersion: VERSION
        };
      }
      lastReason = 'Một số mục chưa đúng cấu trúc hoặc bị trùng lặp/sai phép tính. Hãy tuân thủ chặt quy tắc định dạng.';
    } catch (error) {
      if (error instanceof SyntaxError && attempt < 2) {
        lastReason = 'JSON bị lỗi cú pháp, hãy trả JSON hợp lệ và ngắn gọn hơn.';
        continue;
      }
      throw error;
    }
  }

  throw new Error('AI chưa tạo đủ mục hợp lệ cho mẫu trò chơi này. Hãy thử giảm số lượng hoặc bổ sung nội dung nguồn.');
}

module.exports = {
  VERSION,
  GAME_META,
  minimumCount,
  validateInput,
  buildResponseSchema,
  sanitizeCandidates,
  generateGame
};
