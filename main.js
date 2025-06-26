const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');

console.log('Electron starting...');

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

let serverStarted = false;

// Make dialog available globally
global.showErrorBox = (title, content) => {
  dialog.showErrorBox(title, content);
};

function startServer() {
  if (serverStarted) return;

  console.log('Starting Express server...');

  // Import and start your Express app directly
  const serverPath = path.join(__dirname, 'server.js');

  try {
    // Start the server in the same process
    require(serverPath);
    serverStarted = true;
    console.log('Server started successfully');
  } catch (error) {
    console.error('Failed to start server:', error);
  }
}

function createWindow() {
  console.log('App ready, creating window...');

  // Start server first
  startServer();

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
        devTools: false, // Enable DevTools for debugging
      },
    });

    win.maximize();
    win.show();

    console.log('Loading URL...');
    win.loadURL('http://localhost:9000');

    // // Open DevTools to see any errors
    // win.webContents.openDevTools();

    // Handle load failures
    win.webContents.on(
      'did-fail-load',
      (event, errorCode, errorDescription) => {
        console.error('Failed to load:', errorCode, errorDescription);
      }
    );
  }, 3000);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
