import { expiryFromResponse, secondsRemaining } from '../countdown.js';
import { BRAND_HTML, setupLogo } from '../brand.js';

const PREFETCH_THRESHOLD_SECONDS = 2;
const MIN_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;
const RING_RADIUS = 62;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ≈ 389.6

export function mountOtp(root, onStateChange) {
  root.innerHTML = `
    <div class="screen">
      ${BRAND_HTML}
      <div class="screen-head">
        <h1 class="screen-title">Your code</h1>
      </div>

      <div class="otp-ring-wrapper">
        <svg class="otp-ring-svg" width="160" height="160" viewBox="0 0 160 160">
          <circle class="ring-bg" cx="80" cy="80" r="${RING_RADIUS}" />
          <circle class="ring-progress" id="ring-progress" cx="80" cy="80" r="${RING_RADIUS}" />
        </svg>
        <div class="otp-inner">
          <div class="otp-code" id="otp">——————</div>
          <div class="countdown" id="countdown">—</div>
        </div>
      </div>

      <div class="sync-status" id="status"></div>

      <div class="screen-footer">
        <button type="button" class="link-btn" id="logout">Sign out</button>
      </div>
    </div>
  `;

  setupLogo(root);

  const otpEl = root.querySelector('#otp');
  const countdownEl = root.querySelector('#countdown');
  const statusEl = root.querySelector('#status');
  const logoutEl = root.querySelector('#logout');
  const ringProgress = root.querySelector('#ring-progress');

  let currentExpiryMs = null;
  let totalSeconds = 60;
  let inflight = false;
  let backoffMs = MIN_BACKOFF_MS;
  let tickTimer = null;
  let retryTimer = null;
  let disposed = false;

  function updateRing(remaining) {
    const pct = totalSeconds > 0 ? Math.max(0, Math.min(1, remaining / totalSeconds)) : 0;
    ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct));
    if (pct > 0.5) ringProgress.style.stroke = '#6366f1';
    else if (pct > 0.25) ringProgress.style.stroke = '#f59e0b';
    else ringProgress.style.stroke = '#f87171';
  }

  async function fetchNext({ replaceImmediately }) {
    if (inflight) return;
    inflight = true;
    try {
      const fetchedAt = Date.now();
      const res = await window.api.requestOtp();
      if (disposed) return;
      const expiry = expiryFromResponse(res, fetchedAt);
      if (res.expiresIn) totalSeconds = res.expiresIn;
      else if (expiry) totalSeconds = Math.round((expiry - fetchedAt) / 1000);
      otpEl.textContent = res.otp;
      otpEl.classList.remove('stale');
      currentExpiryMs = expiry;
      backoffMs = MIN_BACKOFF_MS;
      statusEl.textContent = '';
      if (replaceImmediately) tick();
    } catch (err) {
      if (disposed) return;
      const authExpired = err && (err.status === 401 || /AUTH_EXPIRED/.test(err.message || ''));
      if (authExpired) {
        await onStateChange();
        return;
      }
      otpEl.classList.add('stale');
      statusEl.textContent = 'Sync failed — retrying…';
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => fetchNext({ replaceImmediately: true }), backoffMs);
      backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
    } finally {
      inflight = false;
    }
  }

  function tick() {
    if (disposed) return;
    const remaining = secondsRemaining(currentExpiryMs, Date.now());
    countdownEl.textContent = remaining > 0 ? `${remaining}s` : 'Refreshing…';
    if (remaining <= 0) otpEl.classList.add('stale');
    updateRing(remaining);
    if (remaining <= PREFETCH_THRESHOLD_SECONDS && currentExpiryMs != null) {
      fetchNext({ replaceImmediately: remaining <= 0 });
    }
  }

  logoutEl.addEventListener('click', async () => {
    await window.api.logout();
    await onStateChange();
  });

  fetchNext({ replaceImmediately: true });
  tickTimer = setInterval(tick, 250);

  return () => {
    disposed = true;
    clearInterval(tickTimer);
    clearTimeout(retryTimer);
  };
}
