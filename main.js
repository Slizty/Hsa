const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');

console.log('Electron starting...');

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

let serverStarted = false;
let serverInstance = null;
let mainWindow = null;

// Make dialog available globally
global.showErrorBox = (title, content) => {
  dialog.showErrorBox(title, content);
};

function startServer() {
  if (serverStarted) return serverInstance;

  console.log('Starting Express server...');

  // Import and start your Express app directly
  const serverPath = path.join(__dirname, 'server.js');

  try {
    // Start the server in the same process
    serverInstance = require(serverPath);
    serverStarted = true;
    console.log('Server started successfully');
    return serverInstance;
  } catch (error) {
    console.error('Failed to start server:', error);
    global.showErrorBox(
      'Startup Error',
      `Failed to start the server:\n${error.message}`
    );
    return null;
  }
}

function openMainWindow() {
  if (mainWindow) return;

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

  mainWindow = win;
  win.on('closed', () => {
    mainWindow = null;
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
}

function createWindow() {
  console.log('App ready, creating window...');

  // Start server first
  const server = startServer();
  if (!server) {
    app.quit();
    return;
  }

  // Wait for the server to actually listen before loading the URL
  if (server.listening) {
    openMainWindow();
    return;
  }

  let opened = false;
  const openOnce = () => {
    if (opened) return;
    opened = true;
    clearInterval(poll);
    openMainWindow();
  };

  const poll = setInterval(() => {
    if (server.listening) openOnce();
  }, 100);

  server.once('listening', openOnce);
  server.once('error', (error) => {
    clearInterval(poll);
    console.error('Server failed to start:', error);
    global.showErrorBox(
      'Startup Error',
      `Failed to start the server:\n${error.message}`
    );
    app.quit();
  });

  // Fallback in case the listening event was missed
  setTimeout(openOnce, 15000);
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
