const User = require('../models/userModel');

const createDefaultAdmin = async () => {
  try {
    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminUsername || !adminPassword) {
      console.log(
        'ADMIN_USERNAME or ADMIN_PASSWORD not set in config.env, skipping admin creation'
      );
      return;
    }

    // Check if admin user already exists
    const existingAdmin = await User.findOne({ username: adminUsername });

    if (!existingAdmin) {
      // Create default admin user
      await User.create({
        username: adminUsername,
        password: adminPassword,
        passwordConfirm: adminPassword,
        role: 'mo',
      });
      console.log(`Default admin user "${adminUsername}" created successfully`);
    } else {
      console.log(`Admin user "${adminUsername}" already exists`);
    }
  } catch (error) {
    console.error('Error creating default admin user:', error);
  }
};

module.exports = createDefaultAdmin;
