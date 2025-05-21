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
    currentPage: 'Contractors',
  });
});

exports.getInvoices = catchAsync(async (req, res, next) => {
  res.status(200).render('invoice', {
    title: 'Invoices',
    currentPage: 'Invoices',
  });
});

exports.getReceipts = catchAsync(async (req, res, next) => {
  res.status(200).render('receipt', {
    title: 'Reciepts',
    currentPage: 'Reciepts',
  });
});

exports.getUsers = catchAsync(async (req, res, next) => {
  res.status(200).render('user', {
    title: 'Users',
    currentPage: 'Users',
  });
});
