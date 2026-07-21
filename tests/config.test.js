import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('config.load', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    delete process.env.API_BASE;
    delete process.env.X_API_KEY;
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('returns API_BASE and X_API_KEY from env', () => {
    process.env.API_BASE = 'https://otp.example.com';
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(load()).toEqual({ apiBase: 'https://otp.example.com', xApiKey: 'abc123' });
  });

  it('throws when API_BASE is missing', () => {
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/API_BASE/);
  });

  it('throws when X_API_KEY is missing', () => {
    process.env.API_BASE = 'https://otp.example.com';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/X_API_KEY/);
  });

  it('throws when API_BASE is not https', () => {
    process.env.API_BASE = 'http://otp.example.com';
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/https/i);
  });
});
