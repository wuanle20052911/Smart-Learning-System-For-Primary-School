const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const reportCardController = require('../controllers/reportCardController');

const router = express.Router();
router.use(requireAuth);
router.get('/:classId/:studentId', reportCardController.show);
router.put('/:classId/:studentId/comment', reportCardController.saveComment);

module.exports = router;
