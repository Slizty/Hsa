const express = require('express');
const router = express.Router();
const contractorController = require('../controllers/contractorController');
const authController = require('../controllers/authController');

router.use(authController.protect);

router
  .route('/')
  .get(contractorController.getAllContractors) // GET /contractors - Get all contractors
  .post(contractorController.createContractor); // POST /contractors - Create a new contractor

router
  .route('/:id')
  .get(contractorController.getContractor) // GET /contractors/:id - Get a specific contractor
  .patch(contractorController.updateContractor) // PATCH /contractors/:id - Update a contractor
  .delete(contractorController.deleteContractor); // DELETE /contractors/:id - Delete a contractor

// Route for updating equipment
router.patch(
  '/:id/equipment/:equipmentIndex',
  contractorController.updateEquipment
);

module.exports = router;
