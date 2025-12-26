// Admin module entry point
// This file connects admin module with backend

// Export all admin controllers
const adminController = require('./controllers/adminController');
const serviceManagementController = require('./controllers/serviceManagementController');
const notificationController = require('./controllers/notificationController');
const petManagementController = require('./controllers/petManagementController');

// Export all admin models
const AdminDashboard = require('./models/AdminDashboard');
const AdminLog = require('./models/AdminLog');
const SystemSettings = require('./models/SystemSettings');

// Export admin middleware
const { adminAuth, logAdminAction } = require('./middleware/adminAuth');

// Export admin routes
const adminRoutes = require('./routes/adminRoutes');
const serviceManagementRoutes = require('./routes/serviceManagementRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const petManagementRoutes = require('./routes/petManagementRoutes');

// Export admin config
const adminConfig = require('./config/adminConfig');
const connectAdminDB = require('./config/database');

module.exports = {
    // Controllers
    adminController,
    serviceManagementController,
    notificationController,
    petManagementController,
    
    // Models
    AdminDashboard,
    AdminLog,
    SystemSettings,
    
    // Middleware
    adminAuth,
    logAdminAction,
    
    // Routes
    adminRoutes,
    serviceManagementRoutes,
    notificationRoutes,
    petManagementRoutes,
    
    // Config
    adminConfig,
    connectAdminDB
};
