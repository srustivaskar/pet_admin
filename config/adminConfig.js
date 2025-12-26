// Admin module configuration
const adminConfig = {
    // Admin panel settings
    panel: {
        title: 'Pet Service Admin Panel',
        version: '1.0.0',
        theme: 'dark',
        itemsPerPage: 10,
        sessionTimeout: 60 * 60 * 1000, // 1 hour in milliseconds
        maxLoginAttempts: 5,
        lockoutDuration: 30 * 60 * 1000 // 30 minutes in milliseconds
    },
    
    // Dashboard settings
    dashboard: {
        refreshInterval: 30000, // 30 seconds
        charts: {
            revenue: {
                enabled: true,
                period: '30d'
            },
            bookings: {
                enabled: true,
                period: '7d'
            },
            users: {
                enabled: true,
                period: '30d'
            }
        }
    },
    
    // Security settings
    security: {
        requireTwoFactor: false,
        allowedIPs: [], // Empty array means allow all IPs
        logLevel: 'info',
        encryptSensitiveData: true
    },
    
    // Notification settings
    notifications: {
        email: {
            enabled: true,
            events: [
                'user_registration',
                'booking_created',
                'booking_cancelled',
                'system_error'
            ]
        },
        sms: {
            enabled: false,
            events: []
        }
    },
    
    // Backup settings
    backup: {
        enabled: true,
        schedule: 'daily',
        retention: 30, // days
        compression: true
    },
    
    // API rate limiting
    rateLimit: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100, // limit each IP to 100 requests per windowMs
        message: 'Too many requests from this IP, please try again later.'
    }
};

module.exports = adminConfig;
