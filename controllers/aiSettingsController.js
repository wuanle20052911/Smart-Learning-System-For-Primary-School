const { getAIFeaturesEnabled, setAIFeaturesEnabled } = require('../services/aiFeatureSettings');
const { recordAdminActionOrRespond } = require('../services/adminAudit');
const { publicErrorMessage } = require('../services/publicError');

async function getSettings(req, res) {
  try {
    return res.json({ enabled: await getAIFeaturesEnabled() });
  } catch (error) {
    console.error('Could not load AI feature settings:', error);
    return res.status(503).json({ error: publicErrorMessage(error, 'Không thể tải cài đặt AI.') });
  }
}

async function updateSettings(req, res) {
  if (typeof req.body?.enabled !== 'boolean') {
    return res.status(400).json({ error: 'Trạng thái AI phải là true hoặc false.' });
  }
  try {
    const enabled = await setAIFeaturesEnabled(req.body.enabled, req.user.id);
    if (!await recordAdminActionOrRespond(req, res, {
      action: enabled ? 'ai.enabled' : 'ai.disabled',
      target_type: 'system_setting',
      target_id: 'ai_features_enabled',
      details: { enabled }
    })) return;
    return res.json({ enabled, message: enabled ? 'Đã bật các chức năng AI.' : 'Đã tắt các chức năng AI.' });
  } catch (error) {
    console.error('Could not update AI feature settings:', error);
    return res.status(503).json({ error: publicErrorMessage(error, 'Không thể cập nhật cài đặt AI.') });
  }
}

module.exports = { getSettings, updateSettings };
