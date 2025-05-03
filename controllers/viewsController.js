const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

exports.getLogin = catchAsync(async (req, res, next) => {
  res.status(200).render('login', {
    title: 'Log into your account',
  });
});

exports.getContractors = catchAsync(async (req, res, next) => {
  res.status(200).render('contractor', {
    title: 'Contractors',
    currentPage: 'contractors',
  });
});
