const { load } = require('../../config/config.js');

class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function post(pathname, { body, token } = {}) {
  const { apiBase, xApiKey } = load();

  const headers = {
    'Content-Type': 'application/json',
    'X-Api-Key': xApiKey,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${apiBase}${pathname}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body ?? {}),
  });

  let parsed;
  try {
    parsed = await res.json();
  } catch (err) {
    throw new ApiError('Invalid JSON in response', res.status, null);
  }

  if (!res.ok) {
    const msg = (parsed && parsed.message) || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, parsed);
  }

  return parsed;
}

module.exports = { post, ApiError };
