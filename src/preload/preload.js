const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getInitialState: () => ipcRenderer.invoke('getInitialState'),
  login: (username, password) => ipcRenderer.invoke('login', { username, password }),
  setUser: () => ipcRenderer.invoke('setUser'),
  requestOtp: () => ipcRenderer.invoke('requestOtp'),
  logout: () => ipcRenderer.invoke('logout'),
  deviceInfoPreview: () => ipcRenderer.invoke('deviceInfoPreview'),
  onForceLogout: (cb) => ipcRenderer.on('force-logout', () => cb()),
});
