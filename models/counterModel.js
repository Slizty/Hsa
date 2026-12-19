const mongoose = require('mongoose');

// Atomic sequence counters (e.g. invoice numbers per contractor + site)
const counterSchema = new mongoose.Schema({
  _id: String,
  seq: {
    type: Number,
    default: 0,
  },
});

module.exports = mongoose.model('Counter', counterSchema);
