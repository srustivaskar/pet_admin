const mongoose = require('mongoose');

const systemSettingsSchema = new mongoose.Schema({
    siteName: {
        type: String,
        default: 'Pet Service Management System'
    },
    siteDescription: {
        type: String,
        default: 'Complete pet service management solution'
    },
    contactEmail: {
        type: String,
        required: true
    },
    contactPhone: {
        type: String
    },
    maintenanceMode: {
        type: Boolean,
        default: false
    },
    allowUserRegistration: {
        type: Boolean,
        default: true
    },
    emailNotifications: {
        type: Boolean,
        default: true
    },
    smsNotifications: {
        type: Boolean,
        default: false
    },
    maxBookingDays: {
        type: Number,
        default: 30
    },
    cancellationPolicy: {
        type: String,
        default: 'Cancellations must be made at least 24 hours in advance'
    },
    businessHours: {
        monday: { open: String, close: String, closed: { type: Boolean, default: false } },
        tuesday: { open: String, close: String, closed: { type: Boolean, default: false } },
        wednesday: { open: String, close: String, closed: { type: Boolean, default: false } },
        thursday: { open: String, close: String, closed: { type: Boolean, default: false } },
        friday: { open: String, close: String, closed: { type: Boolean, default: false } },
        saturday: { open: String, close: String, closed: { type: Boolean, default: false } },
        sunday: { open: String, close: String, closed: { type: Boolean, default: true } }
    },
    backupSettings: {
        autoBackup: {
            type: Boolean,
            default: true
        },
        backupFrequency: {
            type: String,
            enum: ['daily', 'weekly', 'monthly'],
            default: 'daily'
        },
        lastBackup: {
            type: Date
        }
    },
    securitySettings: {
        maxLoginAttempts: {
            type: Number,
            default: 5
        },
        lockoutDuration: {
            type: Number,
            default: 30
        },
        passwordMinLength: {
            type: Number,
            default: 6
        },
        sessionTimeout: {
            type: Number,
            default: 60
        }
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

systemSettingsSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
