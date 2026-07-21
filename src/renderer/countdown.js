export function expiryFromResponse(response, nowMs = Date.now()) {
  if (response && typeof response.expiresAt === 'string') {
    const t = Date.parse(response.expiresAt);
    if (!Number.isNaN(t)) return t;
  }
  if (response && Number.isFinite(response.expiresIn)) {
    return nowMs + response.expiresIn * 1000;
  }
  return null;
}

export function secondsRemaining(expiryMs, nowMs = Date.now()) {
  if (expiryMs == null) return 0;
  const diff = expiryMs - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / 1000);
}
