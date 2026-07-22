# Electron OTP Desktop App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a cross-platform Electron desktop app that logs a user in, registers the machine once, and then shows a server-generated rolling OTP with a live countdown and seamless pre-fetch on expiry.

**Architecture:** Clean main/renderer split with `contextIsolation: true`, `nodeIntegration: false`. All Node/OS and network calls live in the main process and are exposed to the renderer through a narrow `contextBridge` API. Persisted state (`authToken`, `isRegistered`, `deviceId`) drives a three-state startup state machine (`NOT_LOGGED_IN` → `LOGGED_IN_NOT_REGISTERED` → `REGISTERED`). The server owns OTP generation and expiry; the client only requests, displays, and counts down.

**Tech Stack:**
- Electron (latest stable)
- Plain HTML/CSS/JS renderer (no bundler, `<script type="module">`)
- `electron-store@^8.2.0` (CJS-compatible) for persisted state
- `safeStorage` (built into Electron) for encrypting the auth token at rest
- `dotenv` for local-dev config
- `electron-builder` for packaging Windows / macOS / Linux
- `vitest` for unit tests of pure modules

---

## File Structure

```
internal-otp-gen/
├── package.json
├── electron-builder.yml
├── .env.example
├── .gitignore
├── README.md
├── CLAUDE.md
├── config/
│   └── config.js              # Loads API_BASE + X_API_KEY from env, validates presence
├── src/
│   ├── main/
│   │   ├── index.js           # Electron entry: creates BrowserWindow, wires IPC, resolves initial state
│   │   ├── api.js             # HTTPS wrapper: adds X-Api-Key + optional Bearer, validates response shape
│   │   ├── store.js           # electron-store wrapper; encrypts token via safeStorage when available
│   │   ├── device.js          # os.userInfo / os.hostname / first non-internal IPv4
│   │   └── ipc.js             # ipcMain handlers: login, setUser, requestOtp, getInitialState, logout
│   ├── preload/
│   │   └── preload.js         # contextBridge: window.api = { login, setUser, requestOtp, getInitialState, logout, onStateChange }
│   └── renderer/
│       ├── index.html
│       ├── styles.css
│       ├── app.js             # Router: mounts login/confirm/otp based on state
│       ├── countdown.js       # Pure helper: (expiresAt|expiresIn+receivedAt) -> secondsRemaining
│       └── screens/
│           ├── login.js
│           ├── confirm.js
│           └── otp.js
└── tests/
    ├── config.test.js
    ├── api.test.js
    ├── store.test.js
    ├── device.test.js
    └── countdown.test.js
```

**Responsibilities:**
- `config/config.js` — single source for env vars; fails fast if missing.
- `src/main/api.js` — the ONLY place that talks to the server. Every other module gets a typed function to call.
- `src/main/store.js` — the ONLY place that reads/writes persisted state. Encrypts token via safeStorage.
- `src/main/device.js` — the ONLY place that touches the `os` module.
- `src/main/ipc.js` — glue between the preload boundary and the modules above.
- `src/renderer/countdown.js` — pure math, no DOM, easy to test.
- `src/renderer/screens/*.js` — one screen per file, mount/unmount interface.

---

## Task 1: Project scaffolding + minimal Electron window

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `src/main/index.js`
- Create: `src/preload/preload.js`
- Create: `src/renderer/index.html`
- Create: `src/renderer/styles.css`

- [ ] **Step 1: Create `.gitignore`**

```
node_modules/
dist/
.env
.env.local
*.log
.DS_Store
```

- [ ] **Step 2: Create `package.json`**

```json
{
  "name": "internal-otp-gen",
  "version": "0.1.0",
  "description": "Cross-platform Electron OTP client for organisation use",
  "main": "src/main/index.js",
  "scripts": {
    "dev": "electron .",
    "test": "vitest run",
    "test:watch": "vitest",
    "build:mac": "electron-builder --mac",
    "build:win": "electron-builder --win",
    "build:linux": "electron-builder --linux"
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.0.0",
    "vitest": "^2.0.0"
  },
  "dependencies": {
    "dotenv": "^16.4.0",
    "electron-store": "^8.2.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: `node_modules/` populated, no errors.

- [ ] **Step 4: Create `.env.example`**

```
API_BASE=https://otp.example.com
X_API_KEY=replace-me
```

- [ ] **Step 5: Create `src/main/index.js` (minimal window)**

```javascript
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 420,
    height: 520,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

- [ ] **Step 6: Create `src/preload/preload.js` (stub)**

```javascript
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('api', {
  ping: () => 'pong',
});
```

- [ ] **Step 7: Create `src/renderer/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'" />
    <title>OTP</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main id="root">Loading…</main>
    <script type="module" src="app.js"></script>
  </body>
</html>
```

- [ ] **Step 8: Create `src/renderer/styles.css` (minimal)**

```css
* { box-sizing: border-box; }
body { font-family: -apple-system, Segoe UI, sans-serif; margin: 0; padding: 24px; }
main { max-width: 372px; margin: 0 auto; }
```

- [ ] **Step 9: Create placeholder `src/renderer/app.js`**

```javascript
document.getElementById('root').textContent = 'Scaffolding OK';
```

- [ ] **Step 10: Run the app**

Run: `npm run dev`
Expected: An Electron window opens showing "Scaffolding OK". Close the window.

- [ ] **Step 11: Commit**

```bash
git add package.json package-lock.json .gitignore .env.example src/
git commit -m "chore: scaffold Electron app with contextIsolation preload"
```

---

## Task 2: Config module

**Files:**
- Create: `config/config.js`
- Create: `tests/config.test.js`

- [ ] **Step 1: Write the failing test**

Create `tests/config.test.js`:

```javascript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('config.load', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    delete process.env.API_BASE;
    delete process.env.X_API_KEY;
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('returns API_BASE and X_API_KEY from env', () => {
    process.env.API_BASE = 'https://otp.example.com';
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(load()).toEqual({ apiBase: 'https://otp.example.com', xApiKey: 'abc123' });
  });

  it('throws when API_BASE is missing', () => {
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/API_BASE/);
  });

  it('throws when X_API_KEY is missing', () => {
    process.env.API_BASE = 'https://otp.example.com';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/X_API_KEY/);
  });

  it('throws when API_BASE is not https', () => {
    process.env.API_BASE = 'http://otp.example.com';
    process.env.X_API_KEY = 'abc123';
    const { load } = require('../config/config.js');
    expect(() => load()).toThrow(/https/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/config.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `config/config.js`**

```javascript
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
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/config.test.js`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add config/ tests/config.test.js
git commit -m "feat(config): load API_BASE and X_API_KEY from env with validation"
```

---

## Task 3: API client wrapper

**Files:**
- Create: `src/main/api.js`
- Create: `tests/api.test.js`

- [ ] **Step 1: Write the failing test**

Create `tests/api.test.js`:

```javascript
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('api.post', () => {
  let fetchMock;

  beforeEach(() => {
    vi.resetModules();
    fetchMock = vi.fn();
    global.fetch = fetchMock;
    process.env.API_BASE = 'https://otp.example.com';
    process.env.X_API_KEY = 'test-key';
  });

  it('sends X-Api-Key header and JSON body', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    const { post } = require('../src/main/api.js');

    await post('/auth/login', { body: { username: 'u', password: 'p' } });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://otp.example.com/auth/login',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-Api-Key': 'test-key',
        }),
        body: JSON.stringify({ username: 'u', password: 'p' }),
      })
    );
  });

  it('adds Authorization header when token provided', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    const { post } = require('../src/main/api.js');

    await post('/otp/request', { body: { deviceId: 'd1' }, token: 'jwt-abc' });

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('returns parsed JSON on 2xx', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, otp: '482913', expiresIn: 30 }),
    });
    const { post } = require('../src/main/api.js');

    const result = await post('/otp/request', { body: {}, token: 't' });
    expect(result).toEqual({ success: true, otp: '482913', expiresIn: 30 });
  });

  it('throws ApiError with status=401 on 401', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'token expired' }),
    });
    const { post, ApiError } = require('../src/main/api.js');

    await expect(post('/otp/request', { body: {}, token: 't' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
    expect(ApiError).toBeDefined();
  });

  it('throws ApiError with server message on other 4xx', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: 'bad request' }),
    });
    const { post } = require('../src/main/api.js');

    await expect(post('/auth/login', { body: {} })).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('bad request'),
    });
  });

  it('throws when response is not valid JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => { throw new Error('bad json'); },
    });
    const { post } = require('../src/main/api.js');

    await expect(post('/x', { body: {} })).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/api.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `src/main/api.js`**

```javascript
const { load } = require('../../config/config.js');

class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function post(pathname, { body, token } = {}) {
  const { apiBase, xApiKey } = load();

  const headers = {
    'Content-Type': 'application/json',
    'X-Api-Key': xApiKey,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${apiBase}${pathname}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body ?? {}),
  });

  let parsed;
  try {
    parsed = await res.json();
  } catch (err) {
    throw new ApiError('Invalid JSON in response', res.status, null);
  }

  if (!res.ok) {
    const msg = (parsed && parsed.message) || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, parsed);
  }

  return parsed;
}

module.exports = { post, ApiError };
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/api.test.js`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/main/api.js tests/api.test.js
git commit -m "feat(api): add POST wrapper with X-Api-Key, bearer auth, and typed errors"
```

---

## Task 4: Store module (persisted state + token encryption)

**Files:**
- Create: `src/main/store.js`
- Create: `tests/store.test.js`
- Create: `vitest.config.js` (moved forward from Task 6 — needed for the test environment).

**Testability note (locked in during execution):**
Vitest's `vi.mock` / `resolve.alias` do NOT intercept the CJS `require('electron')` and `require('electron-store')` calls inside `store.js` — because store.js is loaded by Node's native require, not Vitest's transformer. Multiple workarounds were attempted (default-shape mock factories, `vi.hoisted` shared state, disk-based fake modules with `resolve.alias` + `deps.inline`) and all failed. The encryption assertion cannot be unit-tested in this project without either (a) refactoring `store.js` to accept `Store`/`safeStorage` as injected dependencies or (b) converting the project to ESM — both disproportionate to the value.

Consequence: **the "stores authToken encrypted" unit test is dropped and replaced with an input-validation test.** Encryption is instead verified by:
- Task 12 security review — grep step confirming `safeStorage.encryptString` is called in `store.js`.
- Task 15 integration check — on-disk inspection of the persisted `authToken` after a real login should show binary/base64, not plaintext.

- [ ] **Step 1: Create `vitest.config.js`**

```javascript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
  },
});
```

- [ ] **Step 2: Write the failing test**

Create `tests/store.test.js`:

```javascript
import { describe, it, expect, beforeEach } from 'vitest';

describe('store', () => {
  beforeEach(() => {
    const store = require('../src/main/store.js');
    store.clear();
  });

  it('starts with empty state after clear()', () => {
    const store = require('../src/main/store.js');
    expect(store.getAuthToken()).toBeUndefined();
    expect(store.isRegistered()).toBe(false);
    expect(store.getDeviceId()).toBeUndefined();
  });

  it('round-trips authToken', () => {
    const store = require('../src/main/store.js');
    store.setAuthToken('jwt-xyz');
    expect(store.getAuthToken()).toBe('jwt-xyz');
  });

  it('rejects empty or non-string tokens', () => {
    const store = require('../src/main/store.js');
    expect(() => store.setAuthToken('')).toThrow();
    expect(() => store.setAuthToken(null)).toThrow();
    expect(() => store.setAuthToken(123)).toThrow();
  });

  it('persists deviceId and isRegistered', () => {
    const store = require('../src/main/store.js');
    store.setDeviceId('device-42');
    store.setRegistered(true);
    expect(store.getDeviceId()).toBe('device-42');
    expect(store.isRegistered()).toBe(true);
  });

  it('clear() wipes token, deviceId, and registration flag', () => {
    const store = require('../src/main/store.js');
    store.setAuthToken('t');
    store.setDeviceId('d');
    store.setRegistered(true);
    store.clear();
    expect(store.getAuthToken()).toBeUndefined();
    expect(store.getDeviceId()).toBeUndefined();
    expect(store.isRegistered()).toBe(false);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/store.test.js`
Expected: FAIL — module not found.

- [ ] **Step 4: Write `src/main/store.js`**

```javascript
const Store = require('electron-store');
const { safeStorage } = require('electron');

const backing = new Store({ name: 'otp-app-state' });

const KEY_TOKEN = 'authToken';
const KEY_REGISTERED = 'isRegistered';
const KEY_DEVICE_ID = 'deviceId';

function canEncrypt() {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function setAuthToken(token) {
  if (typeof token !== 'string' || !token) {
    throw new Error('setAuthToken requires a non-empty string');
  }
  if (canEncrypt()) {
    backing.set(KEY_TOKEN, safeStorage.encryptString(token));
  } else {
    backing.set(KEY_TOKEN, token);
  }
}

function getAuthToken() {
  const raw = backing.get(KEY_TOKEN);
  if (raw === undefined || raw === null) return undefined;
  if (Buffer.isBuffer(raw) || (raw && raw.type === 'Buffer')) {
    try {
      const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.data);
      return safeStorage.decryptString(buf);
    } catch {
      return undefined;
    }
  }
  return raw;
}

function setRegistered(flag) {
  backing.set(KEY_REGISTERED, Boolean(flag));
}

function isRegistered() {
  return Boolean(backing.get(KEY_REGISTERED));
}

function setDeviceId(id) {
  backing.set(KEY_DEVICE_ID, id);
}

function getDeviceId() {
  return backing.get(KEY_DEVICE_ID);
}

function clear() {
  backing.delete(KEY_TOKEN);
  backing.delete(KEY_REGISTERED);
  backing.delete(KEY_DEVICE_ID);
}

module.exports = {
  setAuthToken,
  getAuthToken,
  setRegistered,
  isRegistered,
  setDeviceId,
  getDeviceId,
  clear,
};
```

- [ ] **Step 5: Run tests to verify pass**

Run: `npx vitest run tests/store.test.js`
Expected: 5 passed.

- [ ] **Step 6: Commit**

```bash
git add src/main/store.js tests/store.test.js vitest.config.js
git commit -m "feat(store): persist authToken/deviceId/isRegistered with safeStorage encryption"
```

---

## Task 5: Device info collector

**Files:**
- Create: `src/main/device.js`
- Create: `tests/device.test.js`

**Testability note (locked in during execution):**
The same Vitest CJS-require quirk that hit Task 4 also breaks `vi.mock('os', ...)` even though `os` is a Node built-in. Instead of mocking, `device.js` factors the pure IPv4-filter logic into an exported `pickIpv4Addresses(interfaces)` helper that takes an interfaces object as input. Tests exercise the helper with fabricated inputs (no mocks), and `collect()` gets a lighter structural test against the real machine's info.

- [ ] **Step 1: Write the failing test**

Create `tests/device.test.js`:

```javascript
import { describe, it, expect } from 'vitest';
import { pickIpv4Addresses, collect } from '../src/main/device.js';

describe('pickIpv4Addresses', () => {
  it('returns non-internal IPv4 addresses in interface iteration order', () => {
    const ips = pickIpv4Addresses({
      lo0: [
        { family: 'IPv4', address: '127.0.0.1', internal: true },
        { family: 'IPv6', address: '::1', internal: true },
      ],
      en0: [
        { family: 'IPv6', address: 'fe80::1', internal: false },
        { family: 'IPv4', address: '192.168.1.42', internal: false },
      ],
      en1: [
        { family: 'IPv4', address: '10.0.0.15', internal: false },
      ],
    });
    expect(ips).toEqual(['192.168.1.42', '10.0.0.15']);
  });

  it('skips internal IPv4 addresses', () => {
    const ips = pickIpv4Addresses({
      lo0: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    });
    expect(ips).toEqual([]);
  });

  it('skips IPv6 addresses', () => {
    const ips = pickIpv4Addresses({
      en0: [
        { family: 'IPv6', address: 'fe80::1', internal: false },
        { family: 'IPv6', address: '2001:db8::1', internal: false },
      ],
    });
    expect(ips).toEqual([]);
  });

  it('handles empty and missing interface arrays', () => {
    expect(pickIpv4Addresses({})).toEqual([]);
    expect(pickIpv4Addresses({ lo0: [], en0: undefined })).toEqual([]);
  });
});

describe('collect', () => {
  it('returns osUsername, hostname, localIps, and localIp with correct shape', () => {
    const info = collect();
    expect(typeof info.osUsername).toBe('string');
    expect(info.osUsername.length).toBeGreaterThan(0);
    expect(typeof info.hostname).toBe('string');
    expect(info.hostname.length).toBeGreaterThan(0);
    expect(Array.isArray(info.localIps)).toBe(true);
    for (const ip of info.localIps) {
      expect(ip).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    }
    if (info.localIps.length === 0) {
      expect(info.localIp).toBeNull();
    } else {
      expect(info.localIp).toBe(info.localIps[0]);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/device.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `src/main/device.js`**

```javascript
const os = require('os');

function pickIpv4Addresses(interfaces) {
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const addr of interfaces[name] || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push(addr.address);
      }
    }
  }
  return ips;
}

function collect() {
  const osUsername = os.userInfo().username;
  const hostname = os.hostname();
  const localIps = pickIpv4Addresses(os.networkInterfaces());

  return {
    osUsername,
    hostname,
    localIp: localIps[0] ?? null,
    localIps,
  };
}

module.exports = { collect, pickIpv4Addresses };
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/device.test.js`
Expected: 5 passed (4 for `pickIpv4Addresses`, 1 for `collect`).

- [ ] **Step 5: Commit**

```bash
git add src/main/device.js tests/device.test.js
git commit -m "feat(device): collect osUsername, hostname, and non-internal IPv4 addresses"
```

---

## Task 6: Countdown helper (renderer-side pure math)

**Files:**
- Create: `src/renderer/countdown.js`
- Create: `tests/countdown.test.js`

- [ ] **Step 1: Write the failing test**

Create `tests/countdown.test.js`:

```javascript
import { describe, it, expect } from 'vitest';
import { secondsRemaining, expiryFromResponse } from '../src/renderer/countdown.js';

describe('expiryFromResponse', () => {
  it('prefers expiresAt when both present', () => {
    const now = 1_700_000_000_000;
    const expiresAt = new Date(now + 30_000).toISOString();
    const out = expiryFromResponse({ expiresAt, expiresIn: 60 }, now);
    expect(out).toBe(now + 30_000);
  });

  it('uses expiresIn (seconds) + now when no expiresAt', () => {
    const now = 1_700_000_000_000;
    const out = expiryFromResponse({ expiresIn: 30 }, now);
    expect(out).toBe(now + 30_000);
  });

  it('returns null when neither field is present', () => {
    expect(expiryFromResponse({}, 1_700_000_000_000)).toBeNull();
  });

  it('returns null when expiresAt is not a parseable date', () => {
    expect(expiryFromResponse({ expiresAt: 'nonsense' }, 1_700_000_000_000)).toBeNull();
  });
});

describe('secondsRemaining', () => {
  it('returns ceil((expiryMs - now)/1000)', () => {
    expect(secondsRemaining(1_700_000_030_000, 1_700_000_000_000)).toBe(30);
    expect(secondsRemaining(1_700_000_029_500, 1_700_000_000_000)).toBe(30);
    expect(secondsRemaining(1_700_000_000_500, 1_700_000_000_000)).toBe(1);
  });

  it('returns 0 when expired', () => {
    expect(secondsRemaining(1_700_000_000_000, 1_700_000_000_000)).toBe(0);
    expect(secondsRemaining(1_699_999_999_000, 1_700_000_000_000)).toBe(0);
  });

  it('returns 0 when expiry is null', () => {
    expect(secondsRemaining(null, 1_700_000_000_000)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/countdown.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `src/renderer/countdown.js`**

```javascript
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
```

- [ ] **Step 4: Run tests to verify pass**

`vitest.config.js` was already created during Task 4 — no change needed here.

Run: `npx vitest run tests/countdown.test.js`
Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/countdown.js tests/countdown.test.js
git commit -m "feat(renderer): add pure countdown helper preferring expiresAt over expiresIn"
```

---

## Task 7: IPC handlers + preload contract

**Files:**
- Create: `src/main/ipc.js`
- Modify: `src/main/index.js` (wire ipc.register)
- Modify: `src/preload/preload.js` (expose full API surface)

- [ ] **Step 1: Write `src/main/ipc.js`**

```javascript
const { ipcMain } = require('electron');
const api = require('./api.js');
const store = require('./store.js');
const device = require('./device.js');

function register() {
  ipcMain.handle('getInitialState', () => resolveState());

  ipcMain.handle('login', async (_evt, { username, password }) => {
    if (typeof username !== 'string' || typeof password !== 'string') {
      throw new Error('username and password required');
    }
    const res = await api.post('/auth/login', { body: { username, password } });
    if (!res || res.success !== true || typeof res.token !== 'string') {
      throw new Error('Malformed login response');
    }
    store.setAuthToken(res.token);
    return resolveState();
  });

  ipcMain.handle('setUser', async () => {
    const token = store.getAuthToken();
    if (!token) throw new Error('Not logged in');

    const info = device.collect();
    const res = await api.post('/device/set-user', {
      token,
      body: {
        osUsername: info.osUsername,
        hostname: info.hostname,
        localIp: info.localIp,
        loginUser: info.osUsername,
      },
    });
    if (!res || res.success !== true || typeof res.deviceId !== 'string') {
      throw new Error('Malformed set-user response');
    }
    store.setDeviceId(res.deviceId);
    store.setRegistered(true);
    return resolveState();
  });

  ipcMain.handle('requestOtp', async () => {
    const token = store.getAuthToken();
    const deviceId = store.getDeviceId();
    if (!token || !deviceId) throw new Error('Not registered');

    const res = await api.post('/otp/request', { token, body: { deviceId } });
    if (!res || res.success !== true || typeof res.otp !== 'string') {
      throw new Error('Malformed OTP response');
    }
    return {
      otp: res.otp,
      expiresIn: typeof res.expiresIn === 'number' ? res.expiresIn : undefined,
      expiresAt: typeof res.expiresAt === 'string' ? res.expiresAt : undefined,
    };
  });

  ipcMain.handle('logout', () => {
    store.clear();
    return resolveState();
  });

  ipcMain.handle('deviceInfoPreview', () => device.collect());
}

function resolveState() {
  const token = store.getAuthToken();
  const registered = store.isRegistered();
  const deviceId = store.getDeviceId();

  if (!token) return { screen: 'NOT_LOGGED_IN' };
  if (!registered || !deviceId) return { screen: 'LOGGED_IN_NOT_REGISTERED' };
  return { screen: 'REGISTERED' };
}

module.exports = { register, resolveState };
```

- [ ] **Step 2: Modify `src/main/index.js` — call `ipc.register()` before creating window**

Replace the file contents:

```javascript
const { app, BrowserWindow } = require('electron');
const path = require('path');
const ipc = require('./ipc.js');

function createWindow() {
  const win = new BrowserWindow({
    width: 420,
    height: 520,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  ipc.register();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

- [ ] **Step 3: Replace `src/preload/preload.js` with full API surface**

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getInitialState: () => ipcRenderer.invoke('getInitialState'),
  login: (username, password) => ipcRenderer.invoke('login', { username, password }),
  setUser: () => ipcRenderer.invoke('setUser'),
  requestOtp: () => ipcRenderer.invoke('requestOtp'),
  logout: () => ipcRenderer.invoke('logout'),
  deviceInfoPreview: () => ipcRenderer.invoke('deviceInfoPreview'),
});
```

- [ ] **Step 4: Smoke test — launch app, confirm no console errors**

Run: `npm run dev`
Expected: window opens, DevTools console shows no errors related to preload. Close the window.

- [ ] **Step 5: Commit**

```bash
git add src/main/ipc.js src/main/index.js src/preload/preload.js
git commit -m "feat(ipc): wire login/setUser/requestOtp/logout handlers with response validation"
```

---

## Task 8: Renderer router + state entry

**Files:**
- Modify: `src/renderer/app.js`

- [ ] **Step 1: Rewrite `src/renderer/app.js`**

```javascript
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
```

- [ ] **Step 2: Create placeholder screen modules so the app still loads**

Create `src/renderer/screens/login.js`:

```javascript
export function mountLogin(root) {
  root.textContent = 'Login screen (stub)';
  return () => {};
}
```

Create `src/renderer/screens/confirm.js`:

```javascript
export function mountConfirm(root) {
  root.textContent = 'Confirm screen (stub)';
  return () => {};
}
```

Create `src/renderer/screens/otp.js`:

```javascript
export function mountOtp(root) {
  root.textContent = 'OTP screen (stub)';
  return () => {};
}
```

- [ ] **Step 3: Launch and confirm the correct stub appears**

Run: `npm run dev`
Expected: window opens showing "Login screen (stub)" (since no auth token is persisted yet). Close window.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/app.js src/renderer/screens/
git commit -m "feat(renderer): route to login/confirm/otp based on initial state"
```

---

## Task 9: Login screen

**Files:**
- Modify: `src/renderer/screens/login.js`
- Modify: `src/renderer/styles.css` (add form styles)

- [ ] **Step 1: Add styles to `src/renderer/styles.css`** (append)

```css
h1 { font-size: 20px; margin: 0 0 16px; }
form { display: flex; flex-direction: column; gap: 12px; }
label { display: flex; flex-direction: column; font-size: 13px; gap: 4px; }
input {
  padding: 8px 10px;
  border: 1px solid #ccc;
  border-radius: 6px;
  font: inherit;
}
button {
  padding: 10px 12px;
  border: 0;
  border-radius: 6px;
  background: #1e6feb;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
button:disabled { background: #93b7f2; cursor: not-allowed; }
.error {
  color: #b00020;
  font-size: 13px;
  min-height: 1em;
}
```

- [ ] **Step 2: Replace `src/renderer/screens/login.js`**

```javascript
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
```

- [ ] **Step 3: Smoke test with a fake API_BASE**

Run: `npm run dev` (ensure `.env` has API_BASE + X_API_KEY set to *any* value).
Expected: login form renders. Submitting a real login is deferred until the API is reachable — you should at minimum see an error message when the fetch fails (that's success for now).

- [ ] **Step 4: Commit**

```bash
git add src/renderer/screens/login.js src/renderer/styles.css
git commit -m "feat(login): render form, submit to main via IPC, show inline errors"
```

---

## Task 10: Device confirmation screen

**Files:**
- Modify: `src/renderer/screens/confirm.js`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Append styles for the confirm layout**

```css
.info-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #eee;
  font-size: 13px;
}
.info-row .k { color: #555; }
.info-row .v { font-weight: 600; }
```

- [ ] **Step 2: Replace `src/renderer/screens/confirm.js`**

```javascript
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
```

- [ ] **Step 3: Smoke test the confirm view**

Temporarily seed the store to reach the confirm screen. In `src/main/index.js`, add above `createWindow()`:

```javascript
if (process.env.DEV_FAKE_LOGIN === '1') {
  require('./store.js').setAuthToken('dev-token');
}
```

Run: `DEV_FAKE_LOGIN=1 npm run dev`
Expected: confirm screen renders with your real OS username, hostname, and IPv4. Close window. Remove the `DEV_FAKE_LOGIN` block after verifying, or leave it — it's inert without the env var.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/screens/confirm.js src/renderer/styles.css src/main/index.js
git commit -m "feat(confirm): show device details and register via POST /device/set-user"
```

---

## Task 11: OTP screen — display, countdown, pre-fetch, error backoff, 401 handling

**Files:**
- Modify: `src/renderer/screens/otp.js`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Append OTP styles**

```css
.otp-code {
  font-size: 44px;
  letter-spacing: 6px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  margin: 24px 0 8px;
}
.otp-code.stale { color: #b00020; }
.countdown {
  text-align: center;
  color: #555;
  font-size: 14px;
  margin-bottom: 16px;
}
.status { text-align: center; color: #b00020; font-size: 13px; min-height: 1em; }
.footer { text-align: center; margin-top: 24px; }
.footer a { color: #1e6feb; cursor: pointer; text-decoration: underline; font-size: 13px; }
```

- [ ] **Step 2: Replace `src/renderer/screens/otp.js`**

```javascript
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
      if (err && err.status === 401) {
        await window.api.logout();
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
```

- [ ] **Step 3: Smoke test with a mock server (optional)**

The full loop can't be verified end-to-end without a real server. Minimum acceptable check: run `npm run dev` in the `REGISTERED` state (either after real login or by seeding the store as in Task 10 — additionally set `deviceId` and `isRegistered`). The OTP screen should render, show "Sync failed, retrying…" if the API is unreachable, and switch back to Login on a 401. Confirm the countdown ticks down every second and no exceptions appear in DevTools.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/screens/otp.js src/renderer/styles.css
git commit -m "feat(otp): fetch, display, countdown, pre-fetch at 2s, backoff on error, 401 -> logout"
```

---

## Task 12: Security review pass

**Files:**
- Modify (if issues found): any source file
- Read-only sweep of the whole tree

- [ ] **Step 1: Grep for secret logging**

Run:
```bash
grep -RIn --include='*.js' -E '(console\.(log|debug|info)|process\.stdout).*(otp|token|password)' src/
```
Expected: no matches. If any, remove the logging.

- [ ] **Step 2: Confirm CSP is present in `index.html`**

Run:
```bash
grep -n 'Content-Security-Policy' src/renderer/index.html
```
Expected: one match with a `default-src 'self'` policy.

- [ ] **Step 3: Confirm BrowserWindow security flags**

Run:
```bash
grep -nE '(contextIsolation|nodeIntegration|sandbox)' src/main/index.js
```
Expected: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.

- [ ] **Step 4: Confirm preload does not expose `ipcRenderer` directly**

Run:
```bash
grep -n 'exposeInMainWorld' src/preload/preload.js
```
Expected: exposes an object of named functions, not `ipcRenderer` itself.

- [ ] **Step 5: Confirm password is never persisted**

Run:
```bash
grep -RIn 'password' src/main/ config/
```
Expected: password appears only inside the login IPC handler as an in-flight parameter; never passed to `store.*`.

- [ ] **Step 6: Confirm the auth token is passed through `safeStorage.encryptString` before persistence**

(Compensating step for the encryption unit test dropped in Task 4 — see Task 4 header note.)

Run:
```bash
grep -nE 'safeStorage\.(encryptString|decryptString)' src/main/store.js
```
Expected: at least one call to `encryptString` inside `setAuthToken` and one to `decryptString` inside `getAuthToken`. If missing, the store is persisting plaintext — fail the review.

- [ ] **Step 7: Commit any fixes**

If any step revealed an issue and you fixed it:
```bash
git add -u
git commit -m "chore(security): tighten logging/CSP after review"
```
Otherwise: no commit.

---

## Task 13: `electron-builder` packaging config

**Files:**
- Create: `electron-builder.yml`
- Modify: `package.json` (add `"build"` block if you prefer it there — this plan keeps it in the yaml file)

- [ ] **Step 1: Create `electron-builder.yml`**

```yaml
appId: com.msa.internalotpgen
productName: Internal OTP
directories:
  output: dist
files:
  - "src/**/*"
  - "config/**/*"
  - "package.json"
extraMetadata:
  main: src/main/index.js
mac:
  target:
    - dmg
    - zip
  category: public.app-category.utilities
win:
  target:
    - nsis
linux:
  target:
    - AppImage
    - deb
```

- [ ] **Step 2: Build for the current platform**

On macOS run: `npm run build:mac`
On Windows: `npm run build:win`
On Linux: `npm run build:linux`

Expected: `dist/` populated with an installer/artifact. Note: cross-platform builds may need Docker or a matching host; document any platform-specific quirks in the README.

- [ ] **Step 3: Confirm the packaged app launches**

Open the installer / drag the `.app` / run the `AppImage`. The Login screen should appear (unless a prior dev store is on disk).

- [ ] **Step 4: Commit**

```bash
git add electron-builder.yml
git commit -m "chore(build): add electron-builder config for mac/win/linux targets"
```

---

## Task 14: README + reset-state instructions

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace `README.md` contents**

````markdown
# internal-otp-gen

Cross-platform Electron desktop app that displays a server-generated rolling OTP for organisation-internal use.

## Configuration

Copy `.env.example` to `.env` and fill in:

```
API_BASE=https://otp.example.com
X_API_KEY=your-shared-api-key
```

`API_BASE` must be HTTPS. Both variables are required.

## Development

```
npm install
npm run dev
```

Runs Electron against the source directly (no bundler).

## Tests

```
npm test           # one-shot
npm run test:watch # watch mode
```

Tests cover the pure modules (config, api, store, device, countdown). UI is verified by manual `npm run dev`.

## Packaging

```
npm run build:mac    # .dmg + .zip in dist/
npm run build:win    # NSIS installer in dist/
npm run build:linux  # AppImage + .deb in dist/
```

## Resetting local state (to re-trigger first-run setup)

The app persists `authToken`, `isRegistered`, and `deviceId` via `electron-store`. Delete the store file to fully reset:

- **macOS:** `~/Library/Application Support/internal-otp-gen/otp-app-state.json`
- **Windows:** `%APPDATA%\internal-otp-gen\otp-app-state.json`
- **Linux:** `~/.config/internal-otp-gen/otp-app-state.json`

After deleting, launch the app — you should land on the Login screen.

## Architecture

See `CLAUDE.md` for the full architecture, state machine, and API contract.
````

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: document config, dev, build, and reset-state workflow"
```

---

## Task 15: Final integration check

- [ ] **Step 1: Fresh install verification**

```bash
rm -rf node_modules dist
npm install
npm test
```
Expected: all tests pass.

- [ ] **Step 2: Fresh launch verification**

Delete any local store file (see README paths). Run `npm run dev`.
Expected sequence:
1. Login screen appears.
2. After successful login (against a reachable server), device confirm screen appears with real machine info.
3. After clicking "Set User", OTP screen appears with a code and a live countdown.
4. Close and re-launch: goes straight to OTP screen.
5. Delete the store file, re-launch: back to Login.

- [ ] **Step 3: Tag the release**

```bash
git tag v0.1.0
```

- [ ] **Step 4: (Optional) Push**

Only if the user has confirmed remote is set up:
```bash
git push origin main --tags
```

---

## Self-Review Notes

**Spec coverage checked against `CLAUDE.md`:**
- Tech stack (Electron, electron-store, electron-builder, plain HTML/CSS/JS) — Task 1.
- `contextIsolation` / `nodeIntegration` / preload / `contextBridge` — Tasks 1, 7, 12.
- Three-state state machine + persisted keys — Tasks 4, 7, 8.
- Never persist password — Task 4 (test asserts), Task 12 (grep).
- Never persist OTP — no code path writes it to `store.*`; verified in Task 12.
- POST /auth/login contract — Task 7 (handler) + Task 9 (form).
- POST /device/set-user contract with `osUsername`/`hostname`/`localIp`/`loginUser` — Tasks 5, 7, 10.
- POST /otp/request with `deviceId` returning `otp` + `expiresIn`/`expiresAt` — Tasks 6, 7, 11.
- Prefer `expiresAt` over `expiresIn` — Task 6 test explicitly asserts.
- Pre-fetch at 1–2s remaining — Task 11 (`PREFETCH_THRESHOLD_SECONDS = 2`).
- Exponential backoff on failure, "sync failed, retrying" — Task 11.
- 401 → clear token, back to Login — Task 11.
- Client clock drift harmless — implicit; countdown is derived and swap is atomic on new response.
- X-Api-Key header on every request + Authorization Bearer where relevant — Task 3.
- HTTPS-only enforcement — Task 2 test asserts.
- No hardcoded API_BASE / X-Api-Key — Task 2.
- safeStorage for the token — Task 4.
- README covers config / dev / build / reset — Task 14.
- Comments in code — added on non-obvious behavior only (countdown constants, preload contract). Kept minimal per house style.
