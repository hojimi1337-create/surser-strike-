const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');

let gameServer = null;
let mainWindow = null;
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      app.setAppUserModelId('com.vectorarena.game');
      const appRoot = app.getAppPath();
      const serverModule = await import(pathToFileURL(path.join(appRoot, 'server', 'server.js')).href);
      const running = serverModule.startServer({
        port: 0,
        host: '0.0.0.0',
        staticRoot: appRoot
      });
      gameServer = running;

      await new Promise((resolve, reject) => {
        running.server.once('listening', resolve);
        running.server.once('error', reject);
      });

      const address = running.server.address();
      if (!address || typeof address === 'string') throw new Error('Could not determine local server port.');
      const lanAddress = Object.values(os.networkInterfaces())
        .flat()
        .find((entry) => entry && (entry.family === 'IPv4' || entry.family === 4) && !entry.internal);
      const host = lanAddress ? lanAddress.address : '127.0.0.1';
      createWindow('http://127.0.0.1:' + address.port + '/?desktop=1&host=' + encodeURIComponent(host) + '&port=' + address.port);
    } catch (error) {
      dialog.showErrorBox('VECTOR ARENA could not start', String(error && error.stack ? error.stack : error));
      app.quit();
    }
  });
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#090d12',
    title: 'VECTOR ARENA',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (targetUrl.startsWith('https://')) shell.openExternal(targetUrl);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(url);
}

app.on('before-quit', () => {
  quitting = true;
  if (gameServer) {
    gameServer.close();
    gameServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && !quitting) {
    app.relaunch();
    app.exit(0);
  }
});
