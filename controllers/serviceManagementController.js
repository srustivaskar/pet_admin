const Service = require('../../backend/models/Service');
const AdminLog = require('../models/AdminLog');

// Get all services for admin
exports.getAllServices = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            category = '',
            isActive = '',
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        if (category) filter.category = category;
        if (isActive !== '') filter.isActive = isActive === 'true';
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { category: { $regex: search, $options: 'i' } }
            ];
        }

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const services = await Service.find(filter)
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Service.countDocuments(filter);

        res.json({
            success: true,
            data: services,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalServices: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get all services error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch services'
        });
    }
};

// Create new service
exports.createService = async (req, res) => {
    try {
        const serviceData = req.body;
        
        const service = new Service(serviceData);
        await service.save();

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'service_created',
            targetId: service._id,
            targetModel: 'Service',
            description: `Created new service: ${service.name}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            metadata: serviceData
        });

        res.status(201).json({
            success: true,
            message: 'Service created successfully',
            data: service
        });

    } catch (error) {
        console.error('Create service error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create service'
        });
    }
};

// Update service
exports.updateService = async (req, res) => {
    try {
        const { serviceId } = req.params;
        const updateData = req.body;

        const service = await Service.findByIdAndUpdate(
            serviceId,
            updateData,
            { new: true, runValidators: true }
        );

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'service_updated',
            targetId: serviceId,
            targetModel: 'Service',
            description: `Updated service: ${service.name}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            metadata: updateData
        });

        res.json({
            success: true,
            message: 'Service updated successfully',
            data: service
        });

    } catch (error) {
        console.error('Update service error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update service'
        });
    }
};

// Delete service
exports.deleteService = async (req, res) => {
    try {
        const { serviceId } = req.params;

        const service = await Service.findByIdAndDelete(serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'service_deleted',
            targetId: serviceId,
            targetModel: 'Service',
            description: `Deleted service: ${service.name}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: 'Service deleted successfully'
        });

    } catch (error) {
        console.error('Delete service error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete service'
        });
    }
};

// Toggle service status (active/inactive)
exports.toggleServiceStatus = async (req, res) => {
    try {
        const { serviceId } = req.params;
        const { isActive } = req.body;

        const service = await Service.findByIdAndUpdate(
            serviceId,
            { isActive },
            { new: true }
        );

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'service_updated',
            targetId: serviceId,
            targetModel: 'Service',
            description: `${isActive ? 'Activated' : 'Deactivated'} service: ${service.name}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: `Service ${isActive ? 'activated' : 'deactivated'} successfully`,
            data: service
        });

    } catch (error) {
        console.error('Toggle service status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update service status'
        });
    }
};
