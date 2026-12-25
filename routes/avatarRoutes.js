const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const adminOnly = require('../middleware/adminOnly');
const avatarController = require('../controllers/avatarController');

const router = express.Router();
router.use(requireAuth);

// Học sinh: hồ sơ nhân vật, lưu trang phục, mua vật phẩm, nhận thưởng mốc học tập, lịch sử giao dịch
router.get('/state', avatarController.studentOnly, avatarController.getMyState);
router.put('/appearance', avatarController.studentOnly, avatarController.saveMyAppearance);
router.post('/shop/purchase', avatarController.studentOnly, avatarController.purchaseShopItem);
router.post('/rewards/claim', avatarController.studentOnly, avatarController.claimLearningMilestone);
router.get('/transactions', avatarController.studentOnly, avatarController.listMyTransactions);

// Giáo viên & Quản trị viên: theo dõi điểm thưởng, thành tích & lịch sử giao dịch học sinh
router.get('/teacher/classes/:classId/rewards', avatarController.teacherOrAdmin, avatarController.listClassRewardsForTeacher);
router.get('/teacher/students/:studentId/transactions', avatarController.teacherOrAdmin, avatarController.listStudentTransactionsForTeacher);

// Quản trị viên: quản lý vật phẩm cửa hàng & cấu hình quy tắc Learning Coins
router.get('/admin/overview', adminOnly, avatarController.getAdminOverview);
router.post('/admin/catalog', adminOnly, avatarController.createAdminCatalogItem);
router.put('/admin/catalog/:id', adminOnly, avatarController.updateAdminCatalogItem);
router.put('/admin/reward-rules/:ruleKey', adminOnly, avatarController.updateAdminRewardRule);

module.exports = router;
