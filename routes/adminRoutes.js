const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const adminOnly = require('../middleware/adminOnly');
const aiUsageController = require('../controllers/aiUsageController');
const aiSettingsController = require('../controllers/aiSettingsController');
const adminAuditController = require('../controllers/adminAuditController');
const errorLogController = require('../controllers/errorLogController');
const adminAgentController = require('../controllers/adminAgentController');
const emailAutomationController = require('../controllers/emailAutomationController');
const schoolBreakController = require('../controllers/schoolBreakController');

const router = express.Router();
router.use(requireAuth, adminOnly);
router.get('/audit-logs', adminAuditController.list);
router.get('/error-logs', errorLogController.list);
router.get('/ai-settings', aiSettingsController.getSettings);
router.put('/ai-settings', aiSettingsController.updateSettings);
router.get('/school-breaks', schoolBreakController.list);
router.put('/school-breaks', schoolBreakController.update);
router.get('/ai-usage/stream', aiUsageController.streamSummary);
router.get('/ai-usage', aiUsageController.getSummary);
router.post('/agent/chat', adminAgentController.chat);
router.post('/email/reminders', emailAutomationController.runReminders);
router.post('/email/weekly-reports', emailAutomationController.runWeeklyReports);
router.post('/email/risk-alerts', emailAutomationController.runRiskAlerts);
router.post('/email/critical-test', emailAutomationController.sendCriticalTest);

module.exports = router;
