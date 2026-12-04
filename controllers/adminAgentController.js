const { getSupabaseAdminClient } = require('../models/supabaseAdminClient');
const { getAIFeaturesEnabled } = require('../services/aiFeatureSettings');
const { recordAIUsage } = require('../services/aiUsage');
const { AdminAgentError, runAdminAgent, validateMessages } = require('../services/adminAgent');

async function chat(req, res) {
  if (req.profile?.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ quản trị viên mới được sử dụng trợ lý dữ liệu AI.' });
  }

  let aiEnabled;
  try {
    aiEnabled = await getAIFeaturesEnabled();
  } catch (error) {
    console.error('Could not check AI feature settings for admin agent:', error);
    return res.status(503).json({ error: 'Không thể xác nhận trạng thái AI. Vui lòng thử lại sau.' });
  }
  if (!aiEnabled) {
    return res.status(503).json({ error: 'Các chức năng AI hiện đang được quản trị viên tắt.' });
  }

  const messages = req.body?.messages;
  const inputError = validateMessages(messages);
  if (inputError) {
    const tooLarge = inputError === 'message_too_long' || inputError === 'too_many_messages';
    return res.status(tooLarge ? 413 : 400).json({
      error: inputError === 'message_too_long'
        ? 'Mỗi tin nhắn tối đa 1000 ký tự.'
        : inputError === 'too_many_messages'
          ? 'Tối đa 10 tin nhắn trong một yêu cầu.'
          : 'Danh sách tin nhắn không hợp lệ.'
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  const startedAt = Date.now();
  const telemetry = {
    model: null,
    promptTokens: 0,
    completionTokens: 0,
    tools: new Set()
  };
  try {
    const result = await runAdminAgent({
      messages,
      client: getSupabaseAdminClient(),
      signal: controller.signal,
      onUsage(usage) {
        telemetry.model = usage.model;
        telemetry.promptTokens += usage.promptTokens;
        telemetry.completionTokens += usage.completionTokens;
      },
      onToolCall(name) {
        if (typeof name === 'string') telemetry.tools.add(name);
      }
    });
    return res.json({
      message: result.message,
      toolCalls: result.toolCalls,
      model: result.model
    });
  } catch (error) {
    if (controller.signal.aborted) {
      return res.status(504).json({ error: 'Trợ lý AI phản hồi quá lâu. Vui lòng thử lại.' });
    }
    if (error instanceof AdminAgentError) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error('Admin agent chat failed:', error);
    return res.status(502).json({ error: 'Không thể hoàn tất câu trả lời AI. Vui lòng thử lại.' });
  } finally {
    clearTimeout(timeout);
    await recordAIUsage({
      userId: req.user?.id,
      feature: 'admin-agent',
      promptVersion: 'admin-agent-v1',
      model: telemetry.model,
      promptTokens: telemetry.promptTokens,
      completionTokens: telemetry.completionTokens,
      latencyMs: Date.now() - startedAt,
      tools: [...telemetry.tools],
      statusCode: res.statusCode
    });
  }
}

module.exports = { chat };
