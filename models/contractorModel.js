const mongoose = require('mongoose');

const contractorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  equipment: [
    {
      name: String,
      daily: Number,
      price: Number,
      type: {
        type: String,
        enum: {
          values: ['equipment', 'resource'],
          message: 'Type must be either "equipment" or "resource"',
        },
        required: true,
      },
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  dues: {
    type: Number,
    default: 0,
  },
});

// Normalize equipment fields: equipment type uses 'daily', resource type uses 'price'
contractorSchema.pre('save', function (next) {
  this.equipment.forEach((equipment) => {
    if (equipment.type === 'resource' && equipment.daily) {
      equipment.price = equipment.daily;
      equipment.daily = undefined;
    } else if (equipment.type === 'equipment' && equipment.price) {
      equipment.daily = equipment.price;
      equipment.price = undefined;
    }
  });
  next();
});

contractorSchema.pre('findByIdAndUpdate', function (next) {
  const update = this.getUpdate();
  const equipment = update.$set?.equipment || update.equipment;

  if (equipment) {
    equipment.forEach((item) => {
      if (item.type === 'resource' && item.daily) {
        item.price = item.daily;
        item.daily = undefined;
      } else if (item.type === 'equipment' && item.price) {
        item.daily = item.price;
        item.price = undefined;
      }
    });
  }

  next();
});

module.exports = mongoose.model('Contractor', contractorSchema);
