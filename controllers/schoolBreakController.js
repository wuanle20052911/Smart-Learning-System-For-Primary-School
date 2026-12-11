const { getSchoolBreaks, setSchoolBreaks, normalizeSchoolBreaks } = require('../services/schoolBreaks');
const { recordAdminActionOrRespond } = require('../services/adminAudit');
const { publicErrorMessage } = require('../services/publicError');

async function list(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ breaks: await getSchoolBreaks() });
  } catch (error) {
    console.error('Could not load school breaks:', error);
    return res.status(503).json({ error: publicErrorMessage(error, 'Không thể tải lịch nghỉ.') });
  }
}

async function update(req, res) {
  const { breaks, error } = normalizeSchoolBreaks(req.body?.breaks);
  if (error) return res.status(400).json({ error });
  try {
    const saved = await setSchoolBreaks(breaks, req.user.id);
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'school_breaks.updated',
      target_type: 'system_setting',
      target_id: 'school_breaks',
      details: { count: saved.length, breaks: saved }
    })) return;
    return res.json({ breaks: saved, message: 'Đã lưu lịch nghỉ.' });
  } catch (saveError) {
    console.error('Could not save school breaks:', saveError);
    return res.status(503).json({ error: saveError.message || 'Không thể lưu lịch nghỉ.' });
  }
}

module.exports = { list, update };
