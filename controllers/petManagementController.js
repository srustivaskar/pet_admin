const Pet = require('../../backend/models/Pet');
const User = require('../../backend/models/User');
const AdminLog = require('../models/AdminLog');

// Get all pets for admin
exports.getAllPets = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            species = '',
            customerId = '',
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        if (species) filter.species = species;
        if (customerId) filter.customerId = customerId;
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { breed: { $regex: search, $options: 'i' } },
                { species: { $regex: search, $options: 'i' } }
            ];
        }

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const pets = await Pet.find(filter)
            .populate('customerId', 'username email phoneNumber')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Pet.countDocuments(filter);

        res.json({
            success: true,
            data: pets,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / parseInt(limit)),
                totalPets: total,
                hasNextPage: parseInt(page) * parseInt(limit) < total,
                hasPrevPage: parseInt(page) > 1
            }
        });

    } catch (error) {
        console.error('Get all pets error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch pets'
        });
    }
};

// Create new pet (admin only)
exports.createPet = async (req, res) => {
    try {
        const petData = req.body;
        
        // Verify customer exists
        const customer = await User.findById(petData.customerId);
        if (!customer) {
            return res.status(404).json({
                success: false,
                message: 'Customer not found'
            });
        }

        const pet = new Pet(petData);
        await pet.save();
        await pet.populate('customerId', 'username email');

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'pet_created',
            targetId: pet._id,
            targetModel: 'Pet',
            description: `Created new pet: ${pet.name} for customer ${customer.username}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            metadata: petData
        });

        res.status(201).json({
            success: true,
            message: 'Pet created successfully',
            data: pet
        });

    } catch (error) {
        console.error('Create pet error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create pet'
        });
    }
};

// Update pet
exports.updatePet = async (req, res) => {
    try {
        const { petId } = req.params;
        const updateData = req.body;

        const pet = await Pet.findByIdAndUpdate(
            petId,
            updateData,
            { new: true, runValidators: true }
        ).populate('customerId', 'username email');

        if (!pet) {
            return res.status(404).json({
                success: false,
                message: 'Pet not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'pet_updated',
            targetId: petId,
            targetModel: 'Pet',
            description: `Updated pet: ${pet.name} for customer ${pet.customerId?.username}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            metadata: updateData
        });

        res.json({
            success: true,
            message: 'Pet updated successfully',
            data: pet
        });

    } catch (error) {
        console.error('Update pet error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update pet'
        });
    }
};

// Delete pet
exports.deletePet = async (req, res) => {
    try {
        const { petId } = req.params;

        const pet = await Pet.findByIdAndDelete(petId).populate('customerId', 'username email');

        if (!pet) {
            return res.status(404).json({
                success: false,
                message: 'Pet not found'
            });
        }

        // Log the action
        await AdminLog.create({
            adminId: req.user.id,
            action: 'pet_deleted',
            targetId: petId,
            targetModel: 'Pet',
            description: `Deleted pet: ${pet.name} for customer ${pet.customerId?.username}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });

        res.json({
            success: true,
            message: 'Pet deleted successfully'
        });

    } catch (error) {
        console.error('Delete pet error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete pet'
        });
    }
};

// Get pet statistics
exports.getPetStats = async (req, res) => {
    try {
        const stats = await Promise.all([
            Pet.countDocuments(),
            Pet.countDocuments({ species: 'dog' }),
            Pet.countDocuments({ species: 'cat' }),
            Pet.countDocuments({ species: 'bird' }),
            Pet.countDocuments({ species: 'other' }),
            Pet.distinct('breed').then(breeds => breeds.length)
        ]);

        res.json({
            success: true,
            data: {
                totalPets: stats[0],
                dogs: stats[1],
                cats: stats[2],
                birds: stats[3],
                others: stats[4],
                uniqueBreeds: stats[5]
            }
        });

    } catch (error) {
        console.error('Get pet stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch pet statistics'
        });
    }
};
