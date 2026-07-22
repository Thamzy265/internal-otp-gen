import { BRAND_HTML, setupLogo } from '../brand.js';

export function mountConfirm(root, onSuccess) {
  root.innerHTML = `
    <div class="screen">
      ${BRAND_HTML}
      <div class="screen-head">
        <h1 class="screen-title">Register this machine</h1>
        <p class="screen-subtitle">Confirm your device details before continuing</p>
      </div>
      <div class="info-list" id="rows">
        <div class="info-row">
          <span class="k">OS username</span><span class="v" id="val-os">—</span>
        </div>
        <div class="info-row">
          <span class="k">Machine name</span><span class="v" id="val-host">—</span>
        </div>
        <div class="info-row">
          <span class="k">Local IPv4</span><span class="v" id="val-ip">—</span>
        </div>
      </div>
      <button id="set-user" type="button" class="btn-primary" disabled>Register device</button>
      <div class="error" id="error" role="alert"></div>
    </div>
  `;

  setupLogo(root);

  const btn = root.querySelector('#set-user');
  const errorEl = root.querySelector('#error');

  async function handleClick() {
    errorEl.textContent = '';
    btn.disabled = true;
    try {
      await window.api.setUser();
      await onSuccess();
    } catch (err) {
      errorEl.textContent = err && err.message ? err.message : 'Registration failed';
      btn.disabled = false;
    }
  }

  btn.addEventListener('click', handleClick);

  window.api.deviceInfoPreview().then((info) => {
    root.querySelector('#val-os').textContent = escape(info.osUsername);
    root.querySelector('#val-host').textContent = escape(info.hostname);
    root.querySelector('#val-ip').textContent = escape(info.localIp ?? '—');
    btn.disabled = false;
  }).catch((err) => {
    errorEl.textContent = `Could not read device info: ${err.message}`;
  });

  return () => btn.removeEventListener('click', handleClick);
}

function escape(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
