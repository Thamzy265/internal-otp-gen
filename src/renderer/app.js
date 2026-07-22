import { mountLogin } from './screens/login.js';
import { mountConfirm } from './screens/confirm.js';
import { mountOtp } from './screens/otp.js';

const root = document.getElementById('root');
let teardown = null;

async function render(state) {
  if (teardown) { teardown(); teardown = null; }
  root.innerHTML = '';

  switch (state.screen) {
    case 'NOT_LOGGED_IN':
      teardown = mountLogin(root, refresh);
      break;
    case 'LOGGED_IN_NOT_REGISTERED':
      teardown = mountConfirm(root, refresh);
      break;
    case 'REGISTERED':
      teardown = mountOtp(root, refresh);
      break;
    default:
      root.textContent = `Unknown state: ${state.screen}`;
  }
}

async function refresh() {
  const state = await window.api.getInitialState();
  render(state);
}

refresh().catch((err) => {
  root.textContent = `Startup error: ${err.message}`;
});

window.api.onForceLogout(() => refresh());
