import { describe, it, expect, beforeEach } from 'vitest';

describe('store', () => {
  beforeEach(() => {
    const store = require('../src/main/store.js');
    store.clear();
  });

  it('starts with empty state after clear()', () => {
    const store = require('../src/main/store.js');
    expect(store.getAuthToken()).toBeUndefined();
    expect(store.isRegistered()).toBe(false);
    expect(store.getDeviceId()).toBeUndefined();
  });

  it('round-trips authToken', () => {
    const store = require('../src/main/store.js');
    store.setAuthToken('jwt-xyz');
    expect(store.getAuthToken()).toBe('jwt-xyz');
  });

  it('rejects empty or non-string tokens', () => {
    const store = require('../src/main/store.js');
    expect(() => store.setAuthToken('')).toThrow();
    expect(() => store.setAuthToken(null)).toThrow();
    expect(() => store.setAuthToken(123)).toThrow();
  });

  it('persists deviceId and isRegistered', () => {
    const store = require('../src/main/store.js');
    store.setDeviceId('device-42');
    store.setRegistered(true);
    expect(store.getDeviceId()).toBe('device-42');
    expect(store.isRegistered()).toBe(true);
  });

  it('clear() wipes token, deviceId, and registration flag', () => {
    const store = require('../src/main/store.js');
    store.setAuthToken('t');
    store.setDeviceId('d');
    store.setRegistered(true);
    store.clear();
    expect(store.getAuthToken()).toBeUndefined();
    expect(store.getDeviceId()).toBeUndefined();
    expect(store.isRegistered()).toBe(false);
  });
});
