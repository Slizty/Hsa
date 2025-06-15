const express = require('express');
const viewController = require('../controllers/viewsController');
const authController = require('../controllers/authController');
const router = express.Router();

router.route('/').get(viewController.getLogin);

router.use(authController.protectViews);

router.route('/contractor').get(viewController.getContractors);

router.route('/invoice').get(viewController.getInvoices);

router.route('/receipt').get(viewController.getReceipts);

router.route('/user').get(viewController.getUsers);

module.exports = router;
