const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// License payload that authController verifies against the embedded public key
const LICENSE_PAYLOAD = 'HSA-LICENSE-V1';

const privateKeyPath = path.join(__dirname, '..', 'License', 'private.pem');
const privateKey = fs.readFileSync(privateKeyPath, 'utf8');

// Sign the payload (Ed25519)
const signature = crypto
  .sign(null, Buffer.from(LICENSE_PAYLOAD), privateKey)
  .toString('base64');

// Save to Desktop and the project's License folder
const desktopPath = path.join(require('os').homedir(), 'Desktop', 'license.key');
fs.writeFileSync(desktopPath, signature);

const licenseDir = path.join(__dirname, '..', 'License');
fs.mkdirSync(licenseDir, { recursive: true });
fs.writeFileSync(path.join(licenseDir, 'license.key'), signature);

console.log('License file has been saved to Desktop as "license.key"');
console.log(`Also saved to: ${path.join(licenseDir, 'license.key')}`);
console.log(
  'Deploy it to: C:\\ProgramData\\license.key on the target machine'
);
