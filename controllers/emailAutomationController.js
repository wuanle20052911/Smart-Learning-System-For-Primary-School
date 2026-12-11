const {
  sendIncompleteAssignmentReminders,
  sendWeeklyLearningReports
} = require('../services/emailAutomation');
const { notifyCriticalError } = require('../services/emailNotification');

async function runReminders(req, res) {
  try {
    return res.json(await sendIncompleteAssignmentReminders());
  } catch (error) {
    await notifyCriticalError({
      title: 'Nhắc nhở bài tập thất bại',
      message: 'Không thể chạy tác vụ nhắc phụ huynh.',
      context: error.stack || error.message
    });
    console.error('Could not run incomplete-assignment email reminders:', error);
    return res.status(500).json({ error: 'Không thể gửi email nhắc nhở.' });
  }
}

async function runWeeklyReports(req, res) {
  try {
    return res.json(await sendWeeklyLearningReports());
  } catch (error) {
    await notifyCriticalError({
      title: 'Báo cáo học tập thất bại',
      message: 'Không thể tổng hợp hoặc gửi báo cáo học tập.',
      context: error.stack || error.message
    });
    console.error('Could not run weekly Gmail reports:', error);
    return res.status(500).json({ error: 'Không thể gửi báo cáo học tập.' });
  }
}

async function runRiskAlerts(req, res) {
  try {
    const { sendLearningRiskAlerts } = require('../services/riskNotification');
    return res.json(await sendLearningRiskAlerts());
  } catch (error) {
    await notifyCriticalError({
      title: 'Cảnh báo học tập thất bại',
      message: 'Không thể đánh giá hoặc gửi cảnh báo học tập cho phụ huynh.',
      context: error.stack || error.message
    });
    console.error('Could not run learning-risk parent alerts:', error);
    return res.status(500).json({ error: 'Không thể gửi cảnh báo học tập cho phụ huynh.' });
  }
}

async function sendCriticalTest(req, res) {
  const result = await notifyCriticalError({
    title: 'Kiểm thử cảnh báo nghiêm trọng',
    message: 'Đây là email kiểm thử từ hệ thống SmartLearning.',
    context: req.ip || 'Không có địa chỉ nguồn'
  });
  if (!result.sent) {
    return res.status(503).json({ error: 'Gmail cảnh báo chưa được cấu hình hoặc gửi thất bại.', reason: result.reason });
  }
  return res.json({ sent: true });
}

module.exports = { runReminders, runWeeklyReports, runRiskAlerts, sendCriticalTest };
