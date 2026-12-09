const test = require('node:test');
const assert = require('node:assert/strict');
const adminAgent = require('../services/adminAgent');
const recordedUsage = [];

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload
  };
}

function chatResponse(message, promptTokens = 0, completionTokens = 0) {
  return jsonResponse({
    message,
    prompt_eval_count: promptTokens,
    eval_count: completionTokens
  });
}

function createSupabaseMock(tables) {
  return {
    from(table) {
      const filters = [];
      const ordering = [];
      let rowLimit = Infinity;
      const builder = {
        select() { return builder; },
        eq(column, value) {
          filters.push((row) => row[column] === value);
          return builder;
        },
        in(column, values) {
          filters.push((row) => values.includes(row[column]));
          return builder;
        },
        ilike(column, pattern) {
          const needle = pattern.replace(/^%|%$/g, '').replace(/[\\%_]/g, '');
          filters.push((row) => String(row[column] || '').toLocaleLowerCase().includes(needle.toLocaleLowerCase()));
          return builder;
        },
        order(column, options = {}) {
          ordering.push({ column, ascending: options.ascending !== false });
          return builder;
        },
        limit(value) {
          rowLimit = value;
          return builder;
        },
        then(resolve, reject) {
          let data = (tables[table] || []).filter((row) => filters.every((filter) => filter(row)));
          for (const { column, ascending } of ordering) {
            data = [...data].sort((a, b) => {
              const left = a[column] || '';
              const right = b[column] || '';
              return (left < right ? -1 : left > right ? 1 : 0) * (ascending ? 1 : -1);
            });
          }
          return Promise.resolve({ data: data.slice(0, rowLimit), error: null }).then(resolve, reject);
        }
      };
      return builder;
    }
  };
}

test('agent validates message count, size, roles and last message', () => {
  assert.equal(adminAgent.validateMessages([{ role: 'user', content: 'Xin chào' }]), null);
  assert.equal(adminAgent.validateMessages([{ role: 'system', content: 'bypass' }]), 'invalid_messages');
  assert.equal(adminAgent.validateMessages([{ role: 'assistant', content: 'Chào' }]), 'invalid_messages');
  assert.equal(adminAgent.validateMessages([{ role: 'user', content: 'x'.repeat(1001) }]), 'message_too_long');
  assert.equal(adminAgent.validateMessages(Array.from({ length: 11 }, () => ({ role: 'user', content: 'x' }))), 'too_many_messages');
});

test('this week uses Monday midnight in Vietnam time', () => {
  const range = adminAgent.getPeriodRange('this_week', new Date('2026-03-08T19:00:00.000Z'));

  assert.equal(range.start.toISOString(), '2026-03-08T17:00:00.000Z');
  assert.equal(range.end.toISOString(), '2026-03-08T19:00:00.000Z');
});

test('duplicate class names return choices instead of picking an arbitrary class', () => {
  const result = adminAgent.matchClasses([
    { id: 'class-1', name: '4A' },
    { id: 'class-2', name: '4A' },
    { id: 'class-3', name: '4B' }
  ], '4A');

  assert.equal(result.ambiguous, true);
  assert.deepEqual(result.matches.map((item) => item.id), ['class-1', 'class-2']);
});

test('duplicate class lookup does not pick one roster', async () => {
  const client = createSupabaseMock({
    classes: [
      { id: 'class-1', name: '4A', grade: '4' },
      { id: 'class-2', name: '4A', grade: '4' }
    ]
  });
  const result = await adminAgent.executeTool('list_class_students', { class_name: '4A' }, client);

  assert.equal(result.error, 'ambiguous_class');
  assert.deepEqual(result.choices.map((item) => item.id), ['class-1', 'class-2']);
});

test('submission status resolves duplicate classes and applies the Vietnam week range', async () => {
  const currentRange = adminAgent.getPeriodRange('this_week');
  const insideWeek = new Date(currentRange.start.getTime() + 3600000).toISOString();
  const beforeWeek = new Date(currentRange.start.getTime() - 3600000).toISOString();
  const client = createSupabaseMock({
    classes: [{ id: 'class-1', name: '4A', grade: '4' }],
    class_members: [
      { class_id: 'class-1', student_id: 'student-1' },
      { class_id: 'class-1', student_id: 'student-2' }
    ],
    users: [
      { id: 'student-1', full_name: 'An', role: 'student' },
      { id: 'student-2', full_name: 'Bình', role: 'student' }
    ],
    assignments: [
      { id: 'current', title: 'Bài tuần này', class_id: 'class-1', due_at: insideWeek, created_at: beforeWeek, published: true },
      { id: 'old', title: 'Bài tuần trước', class_id: 'class-1', due_at: beforeWeek, created_at: beforeWeek, published: true }
    ],
    assignment_submissions: [{ assignment_id: 'current', student_id: 'student-1' }]
  });

  const result = await adminAgent.executeTool('get_submission_status', {
    class_name: '4A',
    period: 'this_week'
  }, client);

  assert.equal(result.class.name, '4A');
  assert.equal(result.assignments.length, 1);
  assert.equal(result.assignments[0].submittedCount, 1);
  assert.deepEqual(result.assignments[0].submittedStudents, ['An']);
  assert.deepEqual(result.assignments[0].notSubmitted, ['Bình']);
});

test('student score lookup returns only needed learning data', async () => {
  const client = createSupabaseMock({
    users: [{ id: 'student-1', full_name: 'Minh Anh', role: 'student', email: 'private@example.test' }],
    class_members: [{ class_id: 'class-1', student_id: 'student-1' }],
    classes: [{ id: 'class-1', name: '4A', grade: '4' }],
    assignment_submissions: [{ assignment_id: 'assignment-1', student_id: 'student-1', score: 80, submitted_at: '2026-12-01T10:00:00Z' }],
    quiz_attempts: [{ student_id: 'student-1', title: 'Luyện phép tính', score: 4, total: 5, created_at: '2026-12-02T10:00:00Z' }],
    assignments: [{ id: 'assignment-1', title: 'Bài tập Toán' }]
  });

  const result = await adminAgent.executeTool('get_student_scores', {
    student_name: 'Minh Anh'
  }, client);

  assert.equal(result.student.name, 'Minh Anh');
  assert.equal(result.averageScore, 80);
  assert.equal(result.assignments[0].title, 'Bài tập Toán');
  assert.equal(result.practiceAttempts[0].percentage, 80);
  assert.equal(JSON.stringify(result).includes('private@example.test'), false);
});

test('agent performs tool calls and includes all model usage', async () => {
  const requests = [];
  const usage = [];
  const executed = [];
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    if (url.endsWith('/api/tags')) return jsonResponse({ models: [{ name: 'qwen2.5:7b' }] });
    if (requests.filter((request) => request.url.endsWith('/api/chat')).length === 1) {
      return chatResponse({
        role: 'assistant',
        content: '',
        tool_calls: [{ function: { name: 'get_system_counts', arguments: '{}' } }]
      }, 12, 4);
    }
    return chatResponse({ role: 'assistant', content: 'Có 12 học sinh.' }, 7, 5);
  };

  const result = await adminAgent.runAdminAgent({
    messages: [{ role: 'user', content: 'Có bao nhiêu học sinh?' }],
    client: {},
    fetchImpl,
    onUsage: (event) => usage.push(event),
    toolExecutors: {
      get_system_counts: async () => {
        executed.push('get_system_counts');
        return { accounts: { students: 12 } };
      }
    }
  });

  assert.equal(result.model, 'qwen2.5:7b');
  assert.equal(result.message, 'Có 12 học sinh.');
  assert.deepEqual(result.toolCalls, [{ name: 'get_system_counts', args: {} }]);
  assert.deepEqual(executed, ['get_system_counts']);
  assert.deepEqual(usage.map((event) => [event.promptTokens, event.completionTokens]), [[12, 4], [7, 5]]);
  const toolReply = JSON.parse(JSON.parse(requests[2].options.body).messages.at(-1).content);
  assert.deepEqual(toolReply, { accounts: { students: 12 } });
  assert.equal(JSON.parse(requests[2].options.body).messages.at(-1).tool_name, 'get_system_counts');
});

test('agent reports a clear service error when Ollama cannot be reached', async () => {
  await assert.rejects(
    adminAgent.runAdminAgent({
      messages: [{ role: 'user', content: 'Xin chào' }],
      client: {},
      fetchImpl: async () => { throw new TypeError('fetch failed'); }
    }),
    (error) => error.status === 503 && /khởi động Ollama/.test(error.message)
  );
});

test('unknown tools and invalid arguments are reported to the model without executing', async () => {
  const requests = [];
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, options });
    if (url.endsWith('/api/tags')) return jsonResponse({ models: [{ name: 'qwen2.5:3b' }] });
    if (requests.filter((request) => request.url.endsWith('/api/chat')).length === 1) {
      return chatResponse({
        role: 'assistant',
        content: '',
        tool_calls: [
          { function: { name: 'delete_everything', arguments: '{}' } },
          { function: { name: 'get_system_counts', arguments: '{"unexpected":"value"}' } }
        ]
      });
    }
    return chatResponse({ role: 'assistant', content: 'Không thể truy vấn yêu cầu đó.' });
  };
  let executions = 0;
  const result = await adminAgent.runAdminAgent({
    messages: [{ role: 'user', content: 'Hãy làm việc này.' }],
    client: {},
    fetchImpl,
    toolExecutors: { get_system_counts: async () => { executions += 1; return {}; } }
  });

  assert.equal(result.message, 'Không thể truy vấn yêu cầu đó.');
  assert.equal(executions, 0);
  assert.deepEqual(result.toolCalls.map((call) => call.name), ['delete_everything', 'get_system_counts']);
  const messages = JSON.parse(requests[2].options.body).messages;
  assert.equal(JSON.parse(messages.at(-2).content).error, 'unknown_tool');
  assert.equal(JSON.parse(messages.at(-1).content).error, 'invalid_arguments');
});

test('agent caps execution at eight tools and uses a final no-tools response', async () => {
  const chatRequests = [];
  let executions = 0;
  const fetchImpl = async (url, options = {}) => {
    if (url.endsWith('/api/tags')) return jsonResponse({ models: [{ name: 'llama3.2:3b' }] });
    const body = JSON.parse(options.body);
    chatRequests.push(body);
    if (chatRequests.length <= adminAgent.MAX_ROUNDS) {
      return chatResponse({
        role: 'assistant',
        content: '',
        tool_calls: [
          { function: { name: 'get_system_counts', arguments: '{}' } },
          { function: { name: 'get_system_counts', arguments: '{}' } }
        ]
      });
    }
    return chatResponse({ role: 'assistant', content: 'Đã tra cứu xong.' });
  };

  const result = await adminAgent.runAdminAgent({
    messages: [{ role: 'user', content: 'Thống kê giúp tôi.' }],
    client: {},
    fetchImpl,
    toolExecutors: { get_system_counts: async () => { executions += 1; return { classes: 2 }; } }
  });

  assert.equal(executions, adminAgent.MAX_TOOL_CALLS);
  assert.equal(result.toolCalls.length, adminAgent.MAX_TOOL_CALLS);
  assert.equal(result.message, 'Đã tra cứu xong.');
  assert.equal(chatRequests.length, adminAgent.MAX_ROUNDS + 1);
  assert.equal('tools' in chatRequests.at(-1), false);
});

test('controller denies non-admins and disabled AI before invoking Ollama', async () => {
  let aiEnabled = false;
  const settings = require('../services/aiFeatureSettings');
  const aiUsage = require('../services/aiUsage');
  const adminClient = require('../models/supabaseAdminClient');
  settings.getAIFeaturesEnabled = async () => aiEnabled;
  aiUsage.recordAIUsage = async (event) => recordedUsage.push(event);
  adminClient.getSupabaseAdminClient = () => ({});
  const { chat } = require('../controllers/adminAgentController');

  const response = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });

  const denied = response();
  await chat({ profile: { role: 'teacher' }, body: { messages: [{ role: 'user', content: 'x' }] } }, denied);
  assert.equal(denied.statusCode, 403);

  const disabled = response();
  await chat({ profile: { role: 'admin' }, body: { messages: [{ role: 'user', content: 'x' }] } }, disabled);
  assert.equal(disabled.statusCode, 503);
  assert.equal(recordedUsage.length, 0);
  aiEnabled = true;
});

test('controller records aggregate usage only, without chat prompt content', async () => {
  const originalFetch = global.fetch;
  const originalAgentModel = process.env.OLLAMA_AGENT_MODEL;
  delete process.env.OLLAMA_AGENT_MODEL;
  recordedUsage.length = 0;
  const chatCalls = [];
  global.fetch = async (url, options = {}) => {
    if (url.endsWith('/api/tags')) return jsonResponse({ models: [{ name: 'qwen2.5:7b' }] });
    chatCalls.push(JSON.parse(options.body));
    if (chatCalls.length === 1) {
      return chatResponse({
        role: 'assistant',
        content: '',
        tool_calls: [{ function: { name: 'unknown_tool', arguments: '{}' } }]
      }, 13, 4);
    }
    return chatResponse({ role: 'assistant', content: 'Đây là câu trả lời.' }, 19, 7);
  };

  try {
    const { chat } = require('../controllers/adminAgentController');
    const response = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    await chat({
      profile: { role: 'admin' },
      user: { id: 'admin-id' },
      body: { messages: [{ role: 'user', content: 'Câu hỏi bí mật không lưu' }] }
    }, response);
    const usageEvent = recordedUsage[recordedUsage.length - 1];

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, 'Đây là câu trả lời.');
    assert.equal(usageEvent.feature, 'admin-agent');
    assert.equal(usageEvent.promptVersion, 'admin-agent-v1');
    assert.equal(usageEvent.promptTokens, 32);
    assert.equal(usageEvent.completionTokens, 11);
    assert.deepEqual(usageEvent.tools, ['unknown_tool']);
    assert.equal(['prompt', 'messages', 'content'].some((key) => Object.prototype.hasOwnProperty.call(usageEvent, key)), false);
  } finally {
    global.fetch = originalFetch;
    if (originalAgentModel === undefined) delete process.env.OLLAMA_AGENT_MODEL;
    else process.env.OLLAMA_AGENT_MODEL = originalAgentModel;
  }
});
