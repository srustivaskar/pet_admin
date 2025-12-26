const User = require('../../backend/models/User');
const Booking = require('../../backend/models/Booking');
const Service = require('../../backend/models/Service');
const Pet = require('../../backend/models/Pet');
const AdminDashboard = require('../models/AdminDashboard');
const AdminLog = require('../models/AdminLog');
const SystemSettings = require('../models/SystemSettings');

// Store active SSE connections for real-time updates
const sseConnections = new Set();

// Get admin dashboard statistics
exports.getDashboardStats = async (req, res) => {
    try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const [
            totalUsers,
            activeUsers,
            totalBookings,
            totalRevenue,
            totalServices,
            totalPets,
            recentBookings,
            todaysBookings,
            topServicesRaw,
            newUsers
        ] = await Promise.all([
            User.countDocuments({ role: 'user' }),
            User.countDocuments({ role: 'user', isActive: true }),
            Booking.countDocuments(),
            Booking.aggregate([
                { $match: { status: 'completed', paymentStatus: 'paid' } },
                { $group: { _id: null, total: { $sum: '$totalPrice' } } }
            ]),
            Service.countDocuments(),
            Pet.countDocuments({ isActive: true }),
            Booking.find()
                .populate('customerId', 'username email')
                .populate('serviceId', 'name')
                .sort({ createdAt: -1 })
                .limit(10),
            // Today's bookings
            Booking.find({
                createdAt: { $gte: startOfDay, $lte: endOfDay }
            })
                .populate('customerId', 'username email')
                .populate('serviceId', 'name')
                .sort({ createdAt: -1 }),
            // Top services by number of bookings
            Booking.aggregate([
                {
                    $group: {
                        _id: '$serviceId',
                        totalBookings: { $sum: 1 }
                    }
                },
                { $sort: { totalBookings: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: 'services',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'service'
                    }
                },
                { $unwind: '$service' },
                {
                    $project: {
                        _id: 0,
                        serviceId: '$service._id',
                        name: '$service.name',
                        price: '$service.price',
                        category: '$service.category',
                        totalBookings: 1
                    }
                }
            ]),
            // Last 5 registered users
            User.find({ role: 'user' })
                .select('username name email createdAt')
                .sort({ createdAt: -1 })
                .limit(5)
        ]);

        const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

        // Update or create dashboard stats
        await AdminDashboard.findOneAndUpdate(
            {},
            {
                totalUsers,
                activeUsers,
                totalBookings,
                totalRevenue: revenue,
                totalServices,
                recentActivities: recentBookings.map(booking => ({
                    type: 'booking_created',
                    description: `New booking by ${booking.customerId?.username || 'Unknown'}`,
                    userId: booking.customerId?._id,
                    timestamp: booking.createdAt
                }))
            },
            { upsert: true, new: true }
        );

        res.json({
            success: true,
            data: {
                totalUsers,
                activeUsers,
                totalBookings,
                totalRevenue: revenue,
                totalServices,
                totalPets,
                recentBookings,
                todaysBookings,
                topServices: topServicesRaw,
                newUsers
            }
        });

    } catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard statistics'
        });
    }
};

// Get all users with pagination and filtering
exports.getAllUsers = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            role = '',
            isActive = '',
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        if (role) filter.role = role;
        if (isActive !== '') filter.isActive = isActive === 'true';
        if (search) {
            filter.$or = [
                { username: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { name: { $regex: search, $options: 'i' } }
            ];
        }

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const users = await User.find(filter)
            .select('-password')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await User.countDocuments(filter);

        res.json({
            success: true,
            data: users,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalUsers: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get all users error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch users'
        });
    }
};

// Update user status (activate/deactivate)
exports.updateUserStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const { isActive, reason } = req.body;

        const user = await User.findByIdAndUpdate(
            userId,
            { isActive },
            { new: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: isActive ? 'user_activated' : 'user_deactivated',
            targetId: userId,
            targetModel: 'User',
            description: `${isActive ? 'Activated' : 'Deactivated'} user ${user.username}${reason ? ` - Reason: ${reason}` : ''}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
            data: user
        });

    } catch (error) {
        console.error('Update user status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update user status'
        });
    }
};

// Delete user
exports.deleteUser = async (req, res) => {
    try {
        const { userId } = req.params;

        const user = await User.findByIdAndDelete(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'user_deleted',
            targetId: userId,
            targetModel: 'User',
            description: `Deleted user ${user.username}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: 'User deleted successfully'
        });

    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete user'
        });
    }
};

// Get all bookings with filtering
exports.getAllBookings = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            status = '',
            customerId = '',
            serviceId = '',
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        if (status) filter.status = status;
        if (customerId) filter.customerId = customerId;
        if (serviceId) filter.serviceId = serviceId;

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const bookings = await Booking.find(filter)
            .populate('customerId', 'username email phoneNumber')
            .populate('serviceId', 'name price category')
            .populate('petId', 'name breed species')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Booking.countDocuments(filter);

        res.json({
            success: true,
            data: bookings,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalBookings: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get all bookings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch bookings'
        });
    }
};

// Update booking status
exports.updateBookingStatus = async (req, res) => {
    try {
        const { bookingId } = req.params;
        const { status, reason } = req.body;

        const booking = await Booking.findByIdAndUpdate(
            bookingId,
            { status },
            { new: true }
        ).populate('customerId', 'username email')
         .populate('serviceId', 'name');

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: `booking_${status}`,
            targetId: bookingId,
            targetModel: 'Booking',
            description: `${status.charAt(0).toUpperCase() + status.slice(1)} booking for ${booking.customerId?.username || 'Unknown'} - Service: ${booking.serviceId?.name || 'Unknown'}${reason ? ` - Reason: ${reason}` : ''}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: `Booking ${status} successfully`,
            data: booking
        });

    } catch (error) {
        console.error('Update booking status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update booking status'
        });
    }
};

// Get admin logs
exports.getAdminLogs = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 50,
            action = '',
            adminId = '',
            startDate = '',
            endDate = '',
            severity = ''
        } = req.query;

        // Build filter object
        const filter = {};
        if (action) filter.action = action;
        if (adminId) filter.adminId = adminId;
        if (severity) filter.severity = severity;
        if (startDate || endDate) {
            filter.timestamp = {};
            if (startDate) filter.timestamp.$gte = new Date(startDate);
            if (endDate) filter.timestamp.$lte = new Date(endDate);
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const logs = await AdminLog.find(filter)
            .populate('adminId', 'username email')
            .populate('targetId', 'username name')
            .sort({ timestamp: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await AdminLog.countDocuments(filter);

        res.json({
            success: true,
            data: logs,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalLogs: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get admin logs error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch admin logs'
        });
    }
};

// Get system settings
exports.getSystemSettings = async (req, res) => {
    try {
        let settings = await SystemSettings.findOne();
        
        if (!settings) {
            settings = await SystemSettings.create({});
        }

        res.json({
            success: true,
            data: settings
        });

    } catch (error) {
        console.error('Get system settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch system settings'
        });
    }
};

// SSE endpoint for real-time dashboard updates
exports.getDashboardUpdates = (req, res) => {
    // Set SSE headers
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // Send initial connection message
    res.write('data: {"type": "connected", "timestamp": "' + new Date().toISOString() + '"}\n\n');

    // Store connection
    const connectionId = Date.now() + '_' + Math.random();
    const connection = { id: connectionId, res };
    sseConnections.add(connection);

    console.log('SSE client connected:', connectionId, 'Total connections:', sseConnections.size);

    // Handle client disconnect
    req.on('close', () => {
        sseConnections.delete(connection);
        console.log('SSE client disconnected:', connectionId, 'Remaining connections:', sseConnections.size);
    });

    req.on('aborted', () => {
        sseConnections.delete(connection);
        console.log('SSE client aborted:', connectionId, 'Remaining connections:', sseConnections.size);
    });
};

// Function to broadcast new booking to all connected admin dashboards
exports.broadcastNewBooking = (bookingData) => {
    const message = {
        type: 'new_booking',
        timestamp: new Date().toISOString(),
        data: bookingData
    };

    const messageText = 'data: ' + JSON.stringify(message) + '\n\n';
    
    sseConnections.forEach(connection => {
        try {
            connection.res.write(messageText);
        } catch (error) {
            console.error('Failed to send SSE message to connection:', connection.id, error);
            sseConnections.delete(connection);
        }
    });

    console.log('Broadcasted new booking to', sseConnections.size, 'admin dashboards');
};

// Update system settings
exports.updateSystemSettings = async (req, res) => {
    try {
        const settings = await SystemSettings.findOneAndUpdate(
            {},
            { ...req.body, updatedBy: req.user.id },
            { upsert: true, new: true }
        );

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'settings_updated',
            description: 'Updated system settings',
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            metadata: req.body
        });

        res.json({
            success: true,
            message: 'System settings updated successfully',
            data: settings
        });

    } catch (error) {
        console.error('Update system settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update system settings'
        });
    }
};
