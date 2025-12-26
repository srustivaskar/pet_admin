const express = require('express');
const router = express.Router();
const {
    getAllServices,
    createService,
    updateService,
    deleteService,
    toggleServiceStatus
} = require('../controllers/serviceManagementController');
const { adminAuth, logAdminAction } = require('../middleware/adminAuth');

// Apply admin authentication to all routes
router.use(adminAuth);

// Service management routes
router.get('/', logAdminAction('services_view'), getAllServices);
router.post('/', logAdminAction('service_create'), createService);
router.put('/:serviceId', logAdminAction('service_update'), updateService);
router.delete('/:serviceId', logAdminAction('service_delete'), deleteService);
router.patch('/:serviceId/status', logAdminAction('service_status_toggle'), toggleServiceStatus);

module.exports = router;
