const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const learningActivityController = require('../controllers/learningActivityController');

const router = express.Router();

router.use(requireAuth);
router.post('/', learningActivityController.create);

module.exports = router;
