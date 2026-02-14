const express = require('express');
const locationController = require('../controllers/locationController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router
  .route('/')
  .get(locationController.getAllLocations)
  .post(locationController.createLocation);

// Seed locations from existing invoices (must be before /:id)
router.post('/seed', locationController.seedLocations);

router
  .route('/:id')
  .patch(locationController.updateLocation)
  .delete(locationController.deleteLocation);

module.exports = router;
