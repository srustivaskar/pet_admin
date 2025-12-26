const express = require('express');
const router = express.Router();
const {
    getNotifications,
    markAsRead,
    getNotificationStats
} = require('../controllers/notificationController');
const { adminAuth, logAdminAction } = require('../middleware/adminAuth');

// Apply admin authentication to all routes
router.use(adminAuth);

// Notification routes
router.get('/', logAdminAction('notifications_view'), getNotifications);
router.get('/stats', logAdminAction('notification_stats_view'), getNotificationStats);
router.put('/:notificationId/read', logAdminAction('notification_read'), markAsRead);

module.exports = router;
