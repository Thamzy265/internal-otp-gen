const Store = require('electron-store');
const { safeStorage } = require('electron');

const backing = new Store({ name: 'otp-app-state' });

const KEY_TOKEN = 'authToken';
const KEY_REGISTERED = 'isRegistered';
const KEY_DEVICE_ID = 'deviceId';
const KEY_LOGIN_AT = 'loginAt';

function canEncrypt() {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function setAuthToken(token) {
  if (typeof token !== 'string' || !token) {
    throw new Error('setAuthToken requires a non-empty string');
  }
  if (canEncrypt()) {
    backing.set(KEY_TOKEN, safeStorage.encryptString(token));
  } else {
    backing.set(KEY_TOKEN, token);
  }
}

function getAuthToken() {
  const raw = backing.get(KEY_TOKEN);
  if (raw === undefined || raw === null) return undefined;
  if (Buffer.isBuffer(raw) || (raw && raw.type === 'Buffer')) {
    try {
      const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.data);
      return safeStorage.decryptString(buf);
    } catch {
      return undefined;
    }
  }
  return raw;
}

function setRegistered(flag) {
  backing.set(KEY_REGISTERED, Boolean(flag));
}

function isRegistered() {
  return Boolean(backing.get(KEY_REGISTERED));
}

function setDeviceId(id) {
  backing.set(KEY_DEVICE_ID, id);
}

function getDeviceId() {
  return backing.get(KEY_DEVICE_ID);
}

function setLoginAt(ts) {
  backing.set(KEY_LOGIN_AT, ts);
}

function getLoginAt() {
  return backing.get(KEY_LOGIN_AT) ?? null;
}

function clearAuth() {
  backing.delete(KEY_TOKEN);
  backing.delete(KEY_LOGIN_AT);
}

function clear() {
  backing.delete(KEY_TOKEN);
  backing.delete(KEY_REGISTERED);
  backing.delete(KEY_DEVICE_ID);
}

module.exports = {
  setAuthToken,
  getAuthToken,
  setRegistered,
  isRegistered,
  setDeviceId,
  getDeviceId,
  setLoginAt,
  getLoginAt,
  clearAuth,
  clear,
};
