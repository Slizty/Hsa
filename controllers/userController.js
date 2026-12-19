const User = require('../models/userModel');
const factory = require('./factory');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get users with pagination and optional username search
exports.getAllUsers = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;

  const filter = {};
  if (req.query.search) {
    filter.username = {
      $regex: escapeRegex(req.query.search),
      $options: 'i',
    };
  }

  const totalUsers = await User.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalUsers / limit), 1);
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const skip = (safePage - 1) * limit;

  const users = await User.find(filter)
    .sort({ username: 1 })
    .skip(skip)
    .limit(limit);

  res.status(200).json({
    status: 'success',
    results: users.length,
    totalResults: totalUsers,
    page: safePage,
    totalPages,
    data: users,
  });
});

// Basic CRUD operations using factory functions
exports.getUser = factory.getOne(User);
exports.createUser = factory.createOne(User);
exports.updateUser = factory.updateOne(User);
exports.deleteUser = factory.deleteOne(User);

// Get current user info
exports.getMe = catchAsync(async (req, res, next) => {
  req.params.id = req.user.id;
  next();
});

// Update current user data (not password)
exports.updateMe = catchAsync(async (req, res, next) => {
  // 1) Check if user is trying to update password
  if (req.body.password || req.body.passwordConfirm) {
    return next(
      new AppError(
        'This route is not for password updates. Please use /updatePassword',
        400
      )
    );
  }

  // 2) Filter unwanted fields that shouldn't be updated
  const filteredBody = {
    username: req.body.username,
  };

  // 3) Update user document
  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredBody, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    status: 'success',
    data: {
      user: updatedUser,
    },
  });
});

// Special route for admins to create users
exports.createUserByAdmin = catchAsync(async (req, res, next) => {
  // Allow admin to set role
  const newUser = await User.create({
    username: req.body.username,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
    role: req.body.role || 'user',
  });

  res.status(201).json({
    status: 'success',
    data: {
      user: newUser,
    },
  });
});
