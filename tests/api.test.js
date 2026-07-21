import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('api.post', () => {
  let fetchMock;

  beforeEach(() => {
    vi.resetModules();
    fetchMock = vi.fn();
    global.fetch = fetchMock;
    process.env.API_BASE = 'https://otp.example.com';
    process.env.X_API_KEY = 'test-key';
  });

  it('sends X-Api-Key header and JSON body', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    const { post } = require('../src/main/api.js');

    await post('/auth/login', { body: { username: 'u', password: 'p' } });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://otp.example.com/auth/login',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-Api-Key': 'test-key',
        }),
        body: JSON.stringify({ username: 'u', password: 'p' }),
      })
    );
  });

  it('adds Authorization header when token provided', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    const { post } = require('../src/main/api.js');

    await post('/otp/request', { body: { deviceId: 'd1' }, token: 'jwt-abc' });

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('returns parsed JSON on 2xx', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, otp: '482913', expiresIn: 30 }),
    });
    const { post } = require('../src/main/api.js');

    const result = await post('/otp/request', { body: {}, token: 't' });
    expect(result).toEqual({ success: true, otp: '482913', expiresIn: 30 });
  });

  it('throws ApiError with status=401 on 401', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'token expired' }),
    });
    const { post, ApiError } = require('../src/main/api.js');

    await expect(post('/otp/request', { body: {}, token: 't' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
    expect(ApiError).toBeDefined();
  });

  it('throws ApiError with server message on other 4xx', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: 'bad request' }),
    });
    const { post } = require('../src/main/api.js');

    await expect(post('/auth/login', { body: {} })).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('bad request'),
    });
  });

  it('throws when response is not valid JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => { throw new Error('bad json'); },
    });
    const { post } = require('../src/main/api.js');

    await expect(post('/x', { body: {} })).rejects.toThrow();
  });
});
