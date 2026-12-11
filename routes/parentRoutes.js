const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const adminOnly = require('../middleware/adminOnly');
const parentController = require('../controllers/parentController');

const router = express.Router();

router.use(requireAuth);
router.get('/dashboard', parentController.parentOnly, parentController.dashboard);
router.get('/children/:studentId/submissions/:itemId', parentController.parentOnly, parentController.submissionReview);
router.get('/children/:studentId/attempts/:itemId', parentController.parentOnly, parentController.attemptReview);
router.get('/children/:studentId/activities', parentController.parentOnly, parentController.activityTimeline);
router.get('/requests/incoming', parentController.parentOnly, parentController.incomingRequests);
router.get('/requests/history', parentController.parentOnly, parentController.requestHistory);
router.delete('/children/:studentId', parentController.parentOnly, parentController.unlinkChild);
router.patch('/requests/:requestId', parentController.parentOnly, parentController.respondToRequest);
router.get('/requests/mine', parentController.studentOnly, parentController.myRequests);
router.post('/requests', parentController.studentOnly, parentController.createRequest);
router.get('/links', adminOnly, parentController.listLinks);
router.post('/links', adminOnly, parentController.createLink);
router.delete('/links/:parentId/:studentId', adminOnly, parentController.removeLink);

module.exports = router;
