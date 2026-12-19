const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dialog } = require('electron');

// License validation constants (Ed25519 — only the public key ships with the app)
const LICENSE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAo+m8x0hQYXlg8YHcWGdUL/D70qOzDXP97mN97SJ59+o=
-----END PUBLIC KEY-----`;
const LICENSE_PAYLOAD = 'HSA-LICENSE-V1';

const failLicense = () => {
  if (typeof global.showErrorBox === 'function') {
    global.showErrorBox('License Error', '4k');
  } else {
    console.error('License Error: 4k');
  }
  process.exit(1);
};

// Validate license on startup (skip only in electron development mode)
const validateLicense = () => {
  // Skip validation only if we're in development mode
  const isDev =
    process.defaultApp ||
    /[\\/]electron-prebuilt[\\/]/.test(process.execPath) ||
    /[\\/]electron[\\/]/.test(process.execPath);

  if (isDev) {
    console.log('Development mode: Skipping license check');
    return;
  }

  try {
    const licensePaths = [path.join('C:', 'ProgramData', 'license.key')];

    let isValid = false;
    for (const licensePath of licensePaths) {
      try {
        if (!fs.existsSync(licensePath)) continue;
        const signature = Buffer.from(
          fs.readFileSync(licensePath, 'utf8').trim(),
          'base64'
        );
        // Verify the license signature with the embedded public key
        if (
          crypto.verify(
            null,
            Buffer.from(LICENSE_PAYLOAD),
            LICENSE_PUBLIC_KEY,
            signature
          )
        ) {
          isValid = true;
          break;
        }
      } catch (error) {
        // Try the next license location
      }
    }

    if (!isValid) {
      failLicense();
    }
  } catch (error) {
    failLicense();
  }
};

// Run validation immediately
validateLicense();

// Create JWT token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES,
  });
};

// Send token in response or cookie
const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  // Set token as cookie (safer in desktop app)
  const cookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: false, // set to true only in production with HTTPS
  };

  res.cookie('jwt', token, cookieOptions);

  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    username: user.username,
    token,
  });
};

// Signup
exports.signup = catchAsync(async (req, res, next) => {
  const newUser = await User.create({
    username: req.body.username,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
  });

  createSendToken(newUser, 201, res);
});

// Login
exports.login = catchAsync(async (req, res, next) => {
  const { username, password } = req.body;

  // 1) Check if username and password exist
  if (!username || !password) {
    return next(new AppError('Please provide username and password', 400));
  }

  // 2) Check if user exists && password is correct
  const user = await User.findOne({ username }).select('+password');

  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Incorrect username or password', 401));
  }

  // 3) If everything ok, send token to client
  createSendToken(user, 200, res);
});

// Logout
exports.logout = (req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ status: 'success' });
};

// Protect routes - middleware to check if user is logged in
exports.protect = catchAsync(async (req, res, next) => {
  // 1) Get token
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token) {
    return next(
      new AppError('You are not logged in! Please log in to get access.', 401)
    );
  }

  // 2) Verify token
  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  // 3) Check if user still exists
  const currentUser = await User.findById(decoded.id);
  if (!currentUser) {
    return next(
      new AppError('The user belonging to this token no longer exists.', 401)
    );
  }

  // GRANT ACCESS TO PROTECTED ROUTE
  req.user = currentUser;
  res.locals.user = currentUser;
  next();
});

// Authorization middleware - restrict to certain roles
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    // roles is an array ['mo', 'user']
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action', 403)
      );
    }
    next();
  };
};

exports.protectViews = catchAsync(async (req, res, next) => {
  // 1) Get token from cookie
  let token;
  if (req.cookies.jwt && req.cookies.jwt !== 'loggedout') {
    token = req.cookies.jwt;
  }

  // 2) If no token, redirect to login
  if (!token) {
    return res.redirect('/Hsa');
  }

  // 3) Verify token
  try {
    const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

    // 4) Check if user still exists
    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      return res.redirect('/Hsa');
    }

    // 5) Grant access
    req.user = currentUser;
    res.locals.user = currentUser;
    next();
  } catch (error) {
    // Token invalid, redirect to login
    return res.redirect('/Hsa');
  }
});
