import { expiryFromResponse, secondsRemaining } from '../countdown.js';

const PREFETCH_THRESHOLD_SECONDS = 2;
const MIN_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;

export function mountOtp(root, onStateChange) {
  root.innerHTML = `
    <h1>Your code</h1>
    <div class="otp-code" id="otp">------</div>
    <div class="countdown" id="countdown">—</div>
    <div class="status" id="status"></div>
    <div class="footer"><a id="logout">Log out</a></div>
  `;

  const otpEl = root.querySelector('#otp');
  const countdownEl = root.querySelector('#countdown');
  const statusEl = root.querySelector('#status');
  const logoutEl = root.querySelector('#logout');

  let currentExpiryMs = null;
  let inflight = false;
  let backoffMs = MIN_BACKOFF_MS;
  let tickTimer = null;
  let retryTimer = null;
  let disposed = false;

  async function fetchNext({ replaceImmediately }) {
    if (inflight) return;
    inflight = true;
    try {
      const res = await window.api.requestOtp();
      if (disposed) return;
      const expiry = expiryFromResponse(res, Date.now());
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
      statusEl.textContent = 'Sync failed, retrying…';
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
    countdownEl.textContent = remaining > 0 ? `Expires in ${remaining}s` : 'Refreshing…';
    if (remaining <= 0) {
      otpEl.classList.add('stale');
    }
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
