# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository status

Greenfield. Only this file and `README.md` exist — no `package.json`, no source, no build config. The content below is the agreed spec for what to build; treat it as the source of truth for architecture and API contract until code lands.

Once the project is scaffolded, add a **Commands** section here (dev run, build per platform, lint, test, reset local state) so subsequent sessions can find them without re-deriving.

## What the app is

A cross-platform Electron desktop app for device-registered rolling OTPs. First launch: user logs in, confirms the machine, registers the device. Subsequent launches: straight to the OTP screen. **The server generates every OTP and owns its lifetime** — the client only requests, displays, and counts down. Client clock drift is therefore harmless; the countdown is a UX cue, not a security control.

## Architecture

### Process split (non-negotiable)

- Electron with `contextIsolation: true`, `nodeIntegration: false`, sandbox where feasible.
- All Node builtins (`os`), filesystem, and network calls live in the **main** process.
- Renderer talks to main **only** through `preload.js` using `contextBridge` + IPC. Do not expose `ipcRenderer` directly; expose a narrow typed API surface.

### State machine (persisted across launches)

Three states, chosen on startup by inspecting persisted keys:

1. `NOT_LOGGED_IN` — Login screen. Trigger: no `authToken`.
2. `LOGGED_IN_NOT_REGISTERED` — Device-confirm screen. Trigger: `authToken` present, `isRegistered` false. **Shown only during initial setup; never again once registered.**
3. `REGISTERED` — OTP screen. Trigger: `isRegistered` true and `deviceId` present.

Persisted keys (via `electron-store`, or keytar for the token if easy): `authToken`, `isRegistered`, `deviceId`. **Never persist the password. Never persist the OTP** — it is short-lived and fetched fresh.

Resetting local state (deleting the `electron-store` file / keychain entry) must re-trigger the full first-run flow. Document this in the README when it's written.

### OTP refresh loop (Screen 3)

- `POST {API_BASE}/otp/request` with `{ deviceId }` → `{ success, otp, expiresIn }` or `{ success, otp, expiresAt }`. **Support both; prefer `expiresAt` when present** (avoids drift between request send and response handling).
- Display OTP large, plus a visible countdown derived from expiry.
- **Pre-fetch** the next code when ~1–2 seconds remain so there is no visible gap where the shown code is already server-expired. Swap OTP + reset countdown atomically from the new response.
- On request failure: show a small "sync failed, retrying" indicator, retry with exponential backoff, keep displaying the last code but mark it visually as possibly-expired.
- On `401`: clear `authToken`, return to Login (state machine drops back to `NOT_LOGGED_IN`).

## API contract

Base URL from config (see below). HTTPS only. Every request carries **both** `Authorization: Bearer <authToken>` (after login) and `X-Api-Key: <key from config>`.

| Screen | Method + Path | Body | Response |
|---|---|---|---|
| Login | `POST /auth/login` | `{ username, password }` | `{ success, token, user }` |
| Device confirm | `POST /device/set-user` | `{ osUsername, hostname, localIp, loginUser }` | `{ success, deviceId }` |
| OTP request | `POST /otp/request` | `{ deviceId }` | `{ success, otp, expiresIn }` or `{ success, otp, expiresAt }` |

Device-confirm inputs are gathered in the **main** process:
- `osUsername` ← `os.userInfo().username`
- `hostname` ← `os.hostname()`
- `localIp` ← `os.networkInterfaces()` filtered to `family === 'IPv4'` and `!internal`

**Validate every server response's shape before using it.** Endpoint paths and field names are the assumed contract — confirm with the real API before shipping.

## Configuration

- `API_BASE` and `X-Api-Key` come from a config file or environment variables. **Never hardcode.**
- All traffic HTTPS.

## Security rules

- `contextIsolation: true`, `nodeIntegration: false`, sandbox where possible.
- Never log the raw OTP or auth token to console, files, or crash reports.
- Prefer OS keychain (keytar) for `authToken` if wiring it up is straightforward; otherwise `electron-store`.
- Treat all server responses as untrusted input.

## Assumptions worth re-confirming before writing code

- Auth is username + password (not email/SSO).
- Server owns OTP generation, expiry, single-use, and validation.
- Endpoint paths and field names above match the real backend.
