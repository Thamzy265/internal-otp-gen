const { powerMonitor, app } = require('electron');
const store = require('./store.js');

const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

let _win = null;
let _timer = null;

function forceLogout() {
  const hadToken = !!store.getAuthToken();
  store.clearAuth();
  if (hadToken && _win && !_win.isDestroyed()) {
    _win.webContents.send('force-logout');
  }
}

function scheduleExpiry(msFromNow) {
  if (_timer) clearTimeout(_timer);
  _timer = setTimeout(forceLogout, msFromNow);
}

// Called from ipc.js immediately after a successful login.
function recordLogin() {
  store.setLoginAt(Date.now());
  scheduleExpiry(SESSION_TTL_MS);
}

// Called from index.js after the BrowserWindow is created.
function register(win) {
  _win = win;

  // Resume or expire any session that was active before this process started.
  const loginAt = store.getLoginAt();
  if (loginAt && store.getAuthToken()) {
    const elapsed = Date.now() - loginAt;
    if (elapsed >= SESSION_TTL_MS) {
      store.clearAuth(); // expired while app was closed
    } else {
      scheduleExpiry(SESSION_TTL_MS - elapsed);
    }
  }

  powerMonitor.on('suspend', forceLogout);     // computer going to sleep
  powerMonitor.on('lock-screen', forceLogout); // screen lock / OS lock screen

  // Clear auth on any quit so OS logout leaves no active session on disk.
  app.on('before-quit', () => store.clearAuth());
}

module.exports = { register, recordLogin };
