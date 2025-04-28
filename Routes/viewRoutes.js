const express = require('express');
const viewController = require('../controllers/viewsController');
const router = express.Router();

router.route('/').get(viewController.getLogin);

module.exports = router;
