const express = require('express');
const userController = require('../controllers/userController');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/login', authController.login);

// Protect all routes after this middleware
router.use(authController.protect);

router.get('/logout', authController.logout);

// Restrict to admin ('mo' role)
router.use(authController.restrictTo('mo'));

// Authentication routes
router.post('/signup', authController.signup);

// User routes for current user
router.get('/me', userController.getMe, userController.getUser);
router.patch('/updateMe', userController.updateMe);

// Admin routes
router
  .route('/')
  .get(userController.getAllUsers)
  .post(userController.createUserByAdmin);

router
  .route('/:id/adjust')
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

// Add this to your API routes file
router.get('/check-role', (req, res) => {
  console.log(1);
  // The protect middleware will add the user to the request
  res.json({ role: req.user.role });
});
module.exports = router;
