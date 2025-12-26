const mongoose = require('mongoose');

const adminDashboardSchema = new mongoose.Schema({
    totalUsers: {
        type: Number,
        default: 0
    },
    activeUsers: {
        type: Number,
        default: 0
    },
    totalBookings: {
        type: Number,
        default: 0
    },
    totalRevenue: {
        type: Number,
        default: 0
    },
    totalServices: {
        type: Number,
        default: 0
    },
    recentActivities: [{
        type: {
            type: String,
            enum: ['user_registered', 'booking_created', 'booking_cancelled', 'service_added', 'payment_received']
        },
        description: String,
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],
    systemStats: {
        serverUptime: {
            type: Number,
            default: 0
        },
        databaseStatus: {
            type: String,
            enum: ['connected', 'disconnected', 'error'],
            default: 'connected'
        },
        lastBackup: {
            type: Date
        }
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

adminDashboardSchema.pre('save', function(next) {
    this.lastUpdated = Date.now();
    next();
});

module.exports = mongoose.model('AdminDashboard', adminDashboardSchema);
