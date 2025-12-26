const express = require('express');
const router = express.Router();
const {
    getAllPets,
    createPet,
    updatePet,
    deletePet,
    getPetStats
} = require('../controllers/petManagementController');
const { adminAuth, logAdminAction } = require('../middleware/adminAuth');

// Apply admin authentication to all routes
router.use(adminAuth);

// Pet management routes
router.get('/', logAdminAction('pets_view'), getAllPets);
router.get('/stats', logAdminAction('pet_stats_view'), getPetStats);
router.post('/', logAdminAction('pet_create'), createPet);
router.put('/:petId', logAdminAction('pet_update'), updatePet);
router.delete('/:petId', logAdminAction('pet_delete'), deletePet);

module.exports = router;
