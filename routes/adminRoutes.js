const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const adminOnly = require('../middleware/adminOnly');
const aiUsageController = require('../controllers/aiUsageController');
const aiSettingsController = require('../controllers/aiSettingsController');
const adminAuditController = require('../controllers/adminAuditController');
const adminAgentController = require('../controllers/adminAgentController');

const router = express.Router();
router.use(requireAuth, adminOnly);
router.get('/audit-logs', adminAuditController.list);
router.get('/ai-settings', aiSettingsController.getSettings);
router.put('/ai-settings', aiSettingsController.updateSettings);
router.get('/ai-usage/stream', aiUsageController.streamSummary);
router.get('/ai-usage', aiUsageController.getSummary);
router.post('/agent/chat', adminAgentController.chat);

module.exports = router;
