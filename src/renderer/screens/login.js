import { BRAND_HTML, setupLogo } from '../brand.js';

export function mountLogin(root, onSuccess) {
  root.innerHTML = `
    <div class="screen">
      ${BRAND_HTML}
      <div class="screen-head">
        <h1 class="screen-title">Welcome back</h1>
        <p class="screen-subtitle">Sign in to access your OTP</p>
      </div>
      <form id="login-form" autocomplete="off">
        <div class="field">
          <label for="username">Username</label>
          <input id="username" name="username" type="text" required autofocus placeholder="Your username" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" required placeholder="Your password" />
        </div>
        <button type="submit" id="submit" class="btn-primary">Sign in</button>
        <div class="error" id="error" role="alert"></div>
      </form>
    </div>
  `;

  setupLogo(root);

  const form = root.querySelector('#login-form');
  const submit = root.querySelector('#submit');
  const errorEl = root.querySelector('#error');

  async function handleSubmit(evt) {
    evt.preventDefault();
    errorEl.textContent = '';
    submit.disabled = true;
    try {
      const username = root.querySelector('#username').value.trim();
      const password = root.querySelector('#password').value;
      await window.api.login(username, password);
      await onSuccess();
    } catch (err) {
      errorEl.textContent = err && err.message ? err.message : 'Login failed';
    } finally {
      submit.disabled = false;
    }
  }

  form.addEventListener('submit', handleSubmit);
  return () => form.removeEventListener('submit', handleSubmit);
}
