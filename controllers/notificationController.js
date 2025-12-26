const Booking = require('../../backend/models/Booking');
const AdminLog = require('../models/AdminLog');
const { sendBookingEmails } = require('../../backend/services/emailService');

// Get all notifications for admin
exports.getNotifications = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            type = '',
            isRead = '',
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        if (type) filter.type = type;
        if (isRead !== '') filter.isRead = isRead === 'true';

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Get recent bookings as notifications
        const bookings = await Booking.find(filter)
            .populate('customerId', 'username email phoneNumber')
            .populate('serviceId', 'name price category')
            .populate('petId', 'name breed species')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        // Transform bookings into notifications
        const notifications = bookings.map(booking => ({
            _id: booking._id,
            type: 'booking',
            title: `New Booking: ${booking.serviceId?.name || 'Service'}`,
            message: `${booking.customerId?.username || 'Customer'} booked ${booking.serviceId?.name || 'a service'}`,
            customer: booking.customerId,
            service: booking.serviceId,
            pet: booking.petId,
            bookingDetails: {
                status: booking.status,
                bookingDate: booking.bookingDate,
                totalAmount: booking.totalAmount,
                paymentStatus: booking.paymentStatus
            },
            isRead: false,
            createdAt: booking.createdAt,
            priority: booking.status === 'pending' ? 'high' : 'normal'
        }));

        const total = await Booking.countDocuments(filter);

        res.json({
            success: true,
            data: notifications,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalNotifications: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications'
        });
    }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'notification_read',
            targetId: notificationId,
            targetModel: 'Booking',
            description: `Marked notification as read`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: 'Notification marked as read'
        });

    } catch (error) {
        console.error('Mark notification as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read'
        });
    }
};

// Get notification statistics
exports.getNotificationStats = async (req, res) => {
    try {
        const stats = await Promise.all([
            Booking.countDocuments({ status: 'pending' }),
            Booking.countDocuments({ status: 'confirmed' }),
            Booking.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
            Booking.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } })
        ]);

        res.json({
            success: true,
            data: {
                pendingBookings: stats[0],
                confirmedBookings: stats[1],
                last24Hours: stats[2],
                last7Days: stats[3],
                unreadNotifications: stats[0] + stats[2]
            }
        });

    } catch (error) {
        console.error('Get notification stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notification statistics'
        });
    }
};

// Send notification to admin for new booking
exports.sendBookingNotification = async (booking) => {
    try {
        // Create admin log entry
        await AdminLog.create({
            action: 'booking_created',
            targetId: booking._id,
            targetModel: 'Booking',
            description: `New booking created by ${booking.customerId}`,
            severity: 'info',
            metadata: {
                bookingId: booking._id,
                customerId: booking.customerId,
                serviceId: booking.serviceId,
                amount: booking.totalAmount
            }
        });

        // Send email notification to admin
        const adminEmail = 'sandhyavaskar1@gmail.com';
        await sendBookingEmails({
            to: adminEmail,
            subject: 'New Booking Notification',
            text: `A new booking has been created. Booking ID: ${booking._id}`,
            html: `<h3>New Booking Notification</h3><p>Booking ID: ${booking._id}</p><p>Customer: ${booking.customerId}</p><p>Service: ${booking.serviceId}</p>`
        });

    } catch (error) {
        console.error('Send booking notification error:', error);
    }
};
