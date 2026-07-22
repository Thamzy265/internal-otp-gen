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

On macOS without a valid signing identity, prepend `CSC_IDENTITY_AUTO_DISCOVERY=false` to skip code signing.

## Resetting local state (to re-trigger first-run setup)

The app persists `authToken`, `isRegistered`, and `deviceId` via `electron-store`. Delete the store file to fully reset:

- **macOS:** `~/Library/Application Support/internal-otp-gen/otp-app-state.json`
- **Windows:** `%APPDATA%\internal-otp-gen\otp-app-state.json`
- **Linux:** `~/.config/internal-otp-gen/otp-app-state.json`

After deleting, launch the app — you should land on the Login screen.

## Architecture

See `CLAUDE.md` for the full architecture, state machine, and API contract.
