const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Generate a 32-digit serial number
const generateSerial = () => {
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 10)).join(
    ''
  );
};

// Encryption key and IV (in real production, these would be stored more securely)
const ENCRYPTION_KEY = crypto.randomBytes(32);
const IV = crypto.randomBytes(16);

// Encrypt the serial
const encryptSerial = (serial) => {
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, IV);
  let encrypted = cipher.update(serial, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
};

// Generate and save the license
const serial = generateSerial();
const encrypted = encryptSerial(serial);

// Save to desktop
const desktopPath = path.join(
  require('os').homedir(),
  'Desktop',
  'license.key'
);
fs.writeFileSync(desktopPath, encrypted);

// Save encryption details for the API (you'll need these values in the API)
console.log('\nIMPORTANT: Copy these values into your authController.js:\n');
console.log(
  `const ENCRYPTION_KEY = Buffer.from('${ENCRYPTION_KEY.toString(
    'hex'
  )}', 'hex');`
);
console.log(`const IV = Buffer.from('${IV.toString('hex')}', 'hex');`);
console.log(`const VALID_SERIAL = '${serial}';\n`);
console.log('License file has been saved to desktop as "license.key"');
