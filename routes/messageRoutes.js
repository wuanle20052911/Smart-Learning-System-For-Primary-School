const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const messageController = require('../controllers/messageController');

const router = express.Router();

router.use(requireAuth);
// Danh sách và số tin chưa đọc gộp mọi cuộc trò chuyện của người xem:
// phụ huynh ↔ giáo viên (kind 'parent') và học sinh ↔ giáo viên (kind 'student').
router.get('/threads', messageController.anyMessagingRole, messageController.threads);
router.get('/unread', messageController.anyMessagingRole, messageController.unread);
// Phụ huynh ↔ giáo viên, theo từng học sinh: otherId là giáo viên (phụ huynh xem) hoặc phụ huynh (giáo viên xem).
router.get('/threads/:studentId/:otherId', messageController.parentOrTeacher, messageController.thread);
router.post('/threads/:studentId/:otherId', messageController.parentOrTeacher, messageController.send);
// Học sinh ↔ giáo viên.
router.get('/student-threads/:studentId/:teacherId', messageController.studentOrTeacher, messageController.studentThread);
router.post('/student-threads/:studentId/:teacherId', messageController.studentOrTeacher, messageController.sendStudent);

module.exports = router;
