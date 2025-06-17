const User = require('../models/userModel');

const createDefaultAdmin = async () => {
  try {
    // Check if admin user already exists
    const existingAdmin = await User.findOne({ username: 'remoke' });

    if (!existingAdmin) {
      // Create default admin user
      await User.create({
        username: 'remoke',
        password: 'Mezo2004',
        passwordConfirm: 'Mezo2004',
        role: 'mo',
      });
      console.log('Default admin user "remoke" created successfully');
    } else {
      console.log('Admin user "remoke" already exists');
    }
  } catch (error) {
    console.error('Error creating default admin user:', error);
  }
};

module.exports = createDefaultAdmin;
