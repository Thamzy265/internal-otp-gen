export function mountConfirm(root, onSuccess) {
  root.innerHTML = `
    <h1>Confirm this machine</h1>
    <div id="rows">Loading device info…</div>
    <button id="set-user" type="button" disabled>Set User</button>
    <div class="error" id="error" role="alert"></div>
  `;

  const rowsEl = root.querySelector('#rows');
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
    rowsEl.innerHTML = `
      <div class="info-row"><span class="k">OS username</span><span class="v">${escape(info.osUsername)}</span></div>
      <div class="info-row"><span class="k">Machine name</span><span class="v">${escape(info.hostname)}</span></div>
      <div class="info-row"><span class="k">Local IPv4</span><span class="v">${escape(info.localIp ?? '—')}</span></div>
    `;
    btn.disabled = false;
  }).catch((err) => {
    rowsEl.textContent = '';
    errorEl.textContent = `Could not read device info: ${err.message}`;
  });

  return () => btn.removeEventListener('click', handleClick);
}

function escape(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
