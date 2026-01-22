const { app, BrowserWindow } = require('electron');
const path = require('path');
const db = require('./database');
const { setupIpcHandlers } = require('./ipc-handlers');
const isDev = process.env.ELECTRON_IS_DEV === '1' || !app.isPackaged;

let mainWindow;

function createWindow() {
  // Use absolute path for preload script
  const preloadPath = path.resolve(__dirname, '../preload.js');
  console.log('Preload path:', preloadPath);
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  
  // Log when preload is loaded
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Window loaded, checking electronAPI...');
    mainWindow.webContents.executeJavaScript('typeof window.electronAPI !== "undefined"')
      .then((hasAPI) => {
        console.log('electronAPI available:', hasAPI);
        if (!hasAPI) {
          console.error('WARNING: electronAPI is not available in renderer!');
        }
      })
      .catch((err) => console.error('Error checking electronAPI:', err));
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../build/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Initialize database and IPC handlers, then create window
app.whenReady().then(async () => {
  // Setup IPC handlers first (they don't depend on database)
  setupIpcHandlers();
  console.log('IPC handlers set up');
  
  try {
    await db.initDatabase();
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    // Continue anyway - some features might not work but app won't crash
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
