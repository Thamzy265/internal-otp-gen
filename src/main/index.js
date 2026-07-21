const { app, BrowserWindow } = require('electron');
const path = require('path');
const ipc = require('./ipc.js');

if (process.env.DEV_FAKE_LOGIN === '1') {
  const store = require('./store.js');
  store.setAuthToken('dev-token');
  if (process.env.DEV_FAKE_REGISTERED === '1') {
    store.setDeviceId('dev-device');
    store.setRegistered(true);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 420,
    height: 520,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  ipc.register();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
