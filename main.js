const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');

console.log('Electron starting...');

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

app.on('ready', () => {
  console.log('App is ready!');
});

let serverProcess;

function createWindow() {
  console.log('App ready, creating window...');
  console.log('Starting Express server...');

  // Start your Express server
  serverProcess = spawn('node', ['server.js'], {
    stdio: 'inherit',
  });

  // Create window after server starts
  setTimeout(() => {
    console.log('Creating window...');
    const win = new BrowserWindow({
      width: 1200,
      height: 800,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    win.maximize();
    win.show();

    console.log('Loading URL...');
    win.loadURL('http://localhost:9000');
  }, 3000); // Increased to 3 seconds
}

app.whenReady().then(createWindow);

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});
