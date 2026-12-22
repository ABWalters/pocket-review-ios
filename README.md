# Pocket Review

A small Expo (React Native) app for reading a pull request on a phone and collecting review notes.
All data in it is made up (`src/data.ts`) and the app makes no requests for data. One codebase runs
on the web and on iOS.

## Run on Linux

Needs Node 22.13 or newer (CI uses 24).

```sh
npm ci
npm run web          # web app on http://localhost:8081
npm run typecheck
npm test             # unit tests
npm run export:web   # static site in dist/
npx playwright install chromium
npm run test:e2e     # browser tests against dist/
```

### On an iPhone with Expo Go

Install Expo Go from the App Store. It supports one Expo SDK at a time: this project uses SDK 58,
so it stops opening here once the store version moves on and until the project is upgraded.
The app uses no custom native modules.

On a real iPhone, Expo Go needs **the same free Expo account** on both sides: run `npx expo login`
once on the computer and sign in inside Expo Go. Then pick one:

| Network | Command | Notes |
| --- | --- | --- |
| Phone and computer on the same LAN | `npx expo start` | Scan the QR code with the Camera app. Port 8081 must be open in the firewall. |
| Both on a tailnet (VPN) | `REACT_NATIVE_PACKAGER_HOSTNAME=<computer's tailnet IP> npx expo start` | Advertises that address in the QR code. Not tried here. |
| Anything else | `npx expo start --tunnel` | Public tunnel through Expo; slower reloads. |

## CI

[`build.yml`](.github/workflows/build.yml) has two jobs. Neither uses secrets or an Apple account.

- **web** (Linux, also on pull requests): dependency check, typecheck, unit tests, web export,
  Playwright.
- **ios** (Apple silicon macOS): `expo prebuild`, a Release device build with signing off, an
  **unsigned** `.ipa` (it cannot be installed as it is), and Simulator screenshots of the inbox and
  of one PR (`-openPR 12` is a launch argument for that). Artifacts are kept for 7 days.

## Later: signing and TestFlight

Not set up. You will need:

1. An Apple Developer Program membership.
2. Your own bundle identifier: change `ios.bundleIdentifier` (and `android.package`) in
   `app.json`; `com.example.pocketreview` is a placeholder. The CI checks name it too.
3. An app record in App Store Connect.

Then choose one route:

- **EAS:** `npx eas-cli build --platform ios` and `npx eas-cli submit --platform ios`. Needs an
  Expo account; EAS can create and hold the certificate and profile. From CI, add an `EXPO_TOKEN`
  secret.
- **GitHub Actions only:** sign the archive with `xcodebuild` and upload it with an App Store
  Connect API key. Suggested secrets, in a protected environment: `IOS_DIST_CERT_P12_BASE64`,
  `IOS_DIST_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `APPLE_TEAM_ID`, `ASC_API_KEY_ID`,
  `ASC_API_ISSUER_ID`, `ASC_API_KEY_P8_BASE64`.

Also replace the placeholder icon in `assets/` and increase `ios.buildNumber` for each upload.

## Still to build, per platform

| Need | iOS | Web |
| --- | --- | --- |
| Access token storage | Keychain, via `expo-secure-store` | No Keychain: a server session with an HttpOnly cookie |
| HTML artifact view | `react-native-webview` in a locked-down configuration | Sandboxed `iframe` |
| Notes that survive a restart | `expo-sqlite` or async storage | IndexedDB or local storage |

Today notes live in memory, and the Artifacts tab is a placeholder.

## Licence

No licence yet. Dependencies keep their own licences; the Inter and JetBrains Mono fonts come from
npm packages under the SIL Open Font License.

The earlier Expo Exact version of this app is in the git history.
