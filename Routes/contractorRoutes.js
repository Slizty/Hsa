const express = require('express');
const router = express.Router();
const contractorController = require('../controllers/contractorController');
const authController = require('../controllers/authController');

router.use(authController.protect);

router
  .route('/')
  .get(contractorController.getAllContractors) // GET /contractors - Get all contractors
  .post(contractorController.createContractor); // POST /contractors - Create a new contractor

// Route for adding new equipment to a contractor
router.post('/:id/equipment', contractorController.addEquipment);

// Route for updating equipment
// Try a more explicit equipment route
router.patch('/:id/equipment/:equipmentIndex', (req, res, next) => {
  contractorController.updateEquipment(req, res, next);
});

router
  .route('/:id')
  .get(contractorController.getContractor) // GET /contractors/:id - Get a specific contractor
  .patch(contractorController.updateContractor) // PATCH /contractors/:id - Update a contractor
  .delete(contractorController.deleteContractor); // DELETE /contractors/:id - Delete a contractor

module.exports = router;
