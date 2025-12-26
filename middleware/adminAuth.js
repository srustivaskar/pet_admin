const jwt = require('jsonwebtoken');
const User = require('../../backend/models/User');
const AdminLog = require('../models/AdminLog');

// Enhanced admin authentication middleware
const adminAuth = async (req, res, next) => {
    try {
        // Get token from header
        const token = req.header('x-auth-token') || req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'No token, authorization denied'
            });
        }

        try {
            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Find user by ID from token
            const user = await User.findById(decoded.userId).select('-password');
            
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Check if user is admin
            if (user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Admin privileges required.'
                });
            }

            // Check if admin account is active
            if (!user.isActive) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin account is deactivated'
                });
            }

            // Add user to request object
            req.user = user;
            
            // Log admin access
            await AdminLog.create({
                adminId: user._id,
                action: 'login_attempt',
                description: `Admin ${user.username} accessed protected route`,
                ipAddress: req.ip,
                userAgent: req.get('User-Agent'),
                severity: 'info'
            });

            next();
        } catch (error) {
            console.error('Token verification error:', error);
            return res.status(401).json({
                success: false,
                message: 'Token is not valid'
            });
        }
    } catch (error) {
        console.error('Admin auth middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Middleware to log admin actions
const logAdminAction = (action) => {
    return async (req, res, next) => {
        // Store original res.json
        const originalJson = res.json;
        
        // Override res.json to log responses
        res.json = function(data) {
            // Log the action if it was successful
            if (res.statusCode >= 200 && res.statusCode < 300 && req.user) {
                AdminLog.create({
                    adminId: req.user.id,
                    action: action,
                    targetId: req.params.id || req.params.userId || req.params.bookingId || req.params.serviceId,
                    description: `${action} - ${req.method} ${req.originalUrl}`,
                    ipAddress: req.ip,
                    userAgent: req.get('User-Agent'),
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        body: req.body,
                        params: req.params,
                        query: req.query
                    }
                }).catch(err => console.error('Failed to log admin action:', err));
            }
            
            // Call original json method
            return originalJson.call(this, data);
        };
        
        next();
    };
};

// Middleware to validate admin permissions for specific actions
const validateAdminPermission = (requiredPermission) => {
    return (req, res, next) => {
        // For now, all admins have all permissions
        // This can be extended to have role-based permissions
        if (req.user && req.user.role === 'admin') {
            next();
        } else {
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions'
            });
        }
    };
};

module.exports = {
    adminAuth,
    logAdminAction,
    validateAdminPermission
};
