const express = require('express');
const router = express.Router();
const {
    getDashboardStats,
    getAllUsers,
    updateUserStatus,
    deleteUser,
    getAllBookings,
    updateBookingStatus,
    getAdminLogs,
    getSystemSettings,
    updateSystemSettings,
    getDashboardUpdates
} = require('../controllers/adminController');
const { adminAuth, logAdminAction } = require('../middleware/adminAuth');

// Apply admin authentication to all routes
router.use(adminAuth);

// Dashboard routes
router.get('/dashboard/stats', logAdminAction('dashboard_view'), getDashboardStats);
router.get('/dashboard/updates', getDashboardUpdates);

// User management routes
router.get('/users', logAdminAction('users_view'), getAllUsers);
router.put('/users/:userId/status', logAdminAction('user_status_update'), updateUserStatus);
router.delete('/users/:userId', logAdminAction('user_delete'), deleteUser);

// Booking management routes
router.get('/bookings', logAdminAction('bookings_view'), getAllBookings);
router.put('/bookings/:bookingId/status', logAdminAction('booking_status_update'), updateBookingStatus);

// Admin logs routes
router.get('/logs', logAdminAction('logs_view'), getAdminLogs);

// System settings routes
router.get('/settings', logAdminAction('settings_view'), getSystemSettings);
router.put('/settings', logAdminAction('settings_update'), updateSystemSettings);

module.exports = router;
