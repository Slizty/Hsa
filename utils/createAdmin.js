const User = require('../models/userModel');

const DEFAULT_ADMIN_USERNAME = 'remoke';
const DEFAULT_ADMIN_PASSWORD = 'Mezo2004';

const createDefaultAdmin = async () => {
  try {
    // Only create a default admin when the database has no users at all
    const userCount = await User.countDocuments();

    if (userCount > 0) {
      return;
    }

    const adminUsername = process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

    // Create default admin user
    await User.create({
      username: adminUsername,
      password: adminPassword,
      passwordConfirm: adminPassword,
      role: 'mo',
    });
    console.log(`Default admin user "${adminUsername}" created successfully`);
  } catch (error) {
    console.error('Error creating default admin user:', error);
  }
};

module.exports = createDefaultAdmin;
