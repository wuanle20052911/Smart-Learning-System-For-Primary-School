const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const messageController = require('../controllers/messageController');

const router = express.Router();

router.use(requireAuth);
router.get('/threads', messageController.parentOrTeacher, messageController.threads);
router.get('/unread', messageController.parentOrTeacher, messageController.unread);
router.get('/threads/:studentId/:otherId', messageController.parentOrTeacher, messageController.thread);
router.post('/threads/:studentId/:otherId', messageController.parentOrTeacher, messageController.send);
router.get('/family/threads', messageController.parentOrStudent, messageController.familyThreads);
router.get('/family/unread', messageController.parentOrStudent, messageController.familyUnread);
router.get('/family/threads/:studentId/:otherId', messageController.parentOrStudent, messageController.familyThread);
router.post('/family/threads/:studentId/:otherId', messageController.parentOrStudent, messageController.sendFamily);

module.exports = router;
