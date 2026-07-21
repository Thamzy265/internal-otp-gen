require('dotenv').config();

function load() {
  const apiBase = process.env.API_BASE;
  const xApiKey = process.env.X_API_KEY;

  if (!apiBase) throw new Error('Missing required env var: API_BASE');
  if (!xApiKey) throw new Error('Missing required env var: X_API_KEY');
  if (!/^https:\/\//i.test(apiBase)) {
    throw new Error('API_BASE must use https://');
  }

  return { apiBase, xApiKey };
}

module.exports = { load };
