const express = require('express');
const { login, registerStudent, registerParent, createTeacher, listManagedUsers, setManagedUserDisabled, resetManagedUserPassword, updateProfile, getProfile, getOAuthConfig, changePassword } = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();

router.post('/login', login);
router.post('/register', registerStudent);
router.post('/register-parent', registerParent);
router.get('/config', getOAuthConfig);
router.post('/teachers', requireAuth, adminOnly, createTeacher);
router.get('/users', requireAuth, adminOnly, listManagedUsers);
router.patch('/users/:id/status', requireAuth, adminOnly, setManagedUserDisabled);
router.post('/users/:id/password-reset', requireAuth, adminOnly, resetManagedUserPassword);
router.put('/profile', requireAuth, updateProfile);
router.get('/profile', requireAuth, getProfile);
router.put('/password', requireAuth, changePassword);

module.exports = router;
