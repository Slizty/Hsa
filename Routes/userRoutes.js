const express = require('express');
const userController = require('../controllers/userController');
const authController = require('../controllers/authController');

const router = express.Router();

// Authentication routes
router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.get('/logout', authController.logout);

// Protect all routes after this middleware
router.use(authController.protect);

// User routes for current user
router.get('/me', userController.getMe, userController.getUser);
router.patch('/updateMe', userController.updateMe);

// Restrict to admin ('mo' role)
router.use(authController.restrictTo('mo'));

// Admin routes
router
  .route('/')
  .get(userController.getAllUsers)
  .post(userController.createUserByAdmin);

router
  .route('/:id')
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

module.exports = router;
