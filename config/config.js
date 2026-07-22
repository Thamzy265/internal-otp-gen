require('dotenv').config();

function load() {
  const apiBase = process.env.API_BASE;
  const xApiKey = process.env.X_API_KEY;

  if (!apiBase) throw new Error('Missing required env var: API_BASE');
  if (!xApiKey) throw new Error('Missing required env var: X_API_KEY');
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(apiBase);
  if (!/^https:\/\//i.test(apiBase) && !isLocalhost) {
    throw new Error('API_BASE must use https:// (http:// allowed only for localhost)');
  }

  return { apiBase, xApiKey };
}

module.exports = { load };
