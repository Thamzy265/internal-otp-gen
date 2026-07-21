export function mountLogin(root, onSuccess) {
  root.innerHTML = `
    <h1>Sign in</h1>
    <form id="login-form" autocomplete="off">
      <label>Username
        <input id="username" name="username" type="text" required autofocus />
      </label>
      <label>Password
        <input id="password" name="password" type="password" required />
      </label>
      <button type="submit" id="submit">Sign in</button>
      <div class="error" id="error" role="alert"></div>
    </form>
  `;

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
