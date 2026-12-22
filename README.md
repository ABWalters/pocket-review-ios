# Pocket Review

Read open GitHub pull requests on a phone, leave notes, and copy them for a coding agent. One
Expo (React Native) codebase runs on iOS and the web. There is no server: the app calls the GitHub
API directly with your read-only token. Without a token it shows made-up demo data.

It covers the inbox with paging and a repository filter; the Overview, Changes, Artifacts and Notes
tabs; diffs with syntax colour and line or range selection; Change and Ask notes on lines, files,
artifacts and the pull request; a Files sheet with list and tree; filters, Viewed marks and Markdown
preview; a Markdown reader and a sandboxed HTML viewer for artifacts; and voice notes.

## Set up

Open **Settings** in the app and paste:

- A **GitHub token**: a [fine-grained token](https://github.com/settings/personal-access-tokens/new)
  with read-only **Pull requests**, **Contents** and **Commit statuses**, and a short expiry.
- Optionally an **OpenAI key** for voice notes.

## Where your data goes

| What | iOS | Web |
| --- | --- | --- |
| Token and key | Keychain, this device only | `localStorage`, **unencrypted** |
| Notes, Viewed marks, settings | SQLite on the device | `localStorage` |

- The token is sent only to `api.github.com` and, for attachments on iOS, to `github.com`.
  Redirects are followed by hand and signed asset addresses are loaded without it.
- The key and audio are sent only to `api.openai.com`. Recordings are deleted after transcription.
- On the web, anyone with the browser profile, or any script running on the same origin, can read
  the token and key. The page loads no third-party scripts and its Content Security Policy limits
  requests to GitHub and OpenAI. Serve it from an origin of its own.
- HTML artifacts run without same-origin access (web) or in a web view with no bridge, storage or
  cookies (iOS). Their policy blocks network requests and navigation is refused. Do not type
  secrets into them.

## Limits

| Limit | Why |
| --- | --- |
| A fine-grained token covers one owner (you or one organisation). | GitHub's token design. Reviews across several organisations need a token per owner, which the app does not support. |
| Check runs may be hidden on private repositories. | Fine-grained tokens have no Checks permission. The app shows commit statuses instead, or says checks are not visible. |
| Artifacts need GitHub's preview. | GitHub documents them as readable with Pull requests: read; not tried here with a fine-grained token. |
| Private images and videos in artifacts do not load on the web. | `github.com` sends no CORS headers, so a browser cannot fetch them with the token. A link to GitHub is shown. |
| Voice needs your own OpenAI key on each device. | There is no server to hold it. |
| Notes do not sync between devices. | They are stored on each device. |
| On iOS, artifact text is quoted a block at a time. | React Native does not report selected text. |
| No swipe-back gesture on iOS, and no animated pill. | Not built. |
| Dictated text is not shaded; Undo removes it. | React Native text inputs cannot shade a range. |
| Syntax colour is per line. | A small tokenizer, so multi-line comments and strings are not tracked. |
| No tablet side panel. | The layout is a single column up to 680 px. |

## Code

- `src/domain`: pure logic (patch parsing, reading order, filters, notes, feedback text), no UI.
- `src/github`, `src/openai`: the two outside services. `src/demo` implements the GitHub one.
- `src/storage`, `src/platform`: per-platform files (`*.web.ts` for browsers).
- `src/ui`, `src/screens`: React Native components.

## Run on Linux

Needs Node 22.13 or newer (CI uses 24).

```sh
npm ci
npm run web          # web app on http://localhost:8081
npm run typecheck
npm test             # unit tests
npm run export:web   # static site in dist/
npx playwright install chromium
npm run test:e2e     # browser tests against dist/, screenshots in test-results/
```

### On an iPhone with Expo Go

Install Expo Go from the App Store. It supports one Expo SDK at a time: this project uses SDK 58,
so it stops opening here once the store version moves on and until the project is upgraded.
Every native module the app uses is part of Expo Go, so no development build is needed. Nothing has
been tried on a real iPhone yet.

On a real iPhone, Expo Go needs **the same free Expo account** on both sides: run `npx expo login`
once on the computer and sign in inside Expo Go. Then pick one:

| Network | Command | Notes |
| --- | --- | --- |
| Phone and computer on the same LAN | `npx expo start` | Scan the QR code with the Camera app. Port 8081 must be open in the firewall. |
| Both on a tailnet (VPN) | `REACT_NATIVE_PACKAGER_HOSTNAME=<computer's tailnet IP> npx expo start` | Advertises that address in the QR code. Not tried here. |
| Anything else | `npx expo start --tunnel` | Public tunnel through Expo; slower reloads. |

### Expo Go without a running computer

[`eas-update.yml`](.github/workflows/eas-update.yml) publishes each push to `main` as an update that
Expo Go can open. It does nothing until both of these exist:

1. An Expo project: `npx eas-cli@latest login`, then `npx eas-cli@latest init`, and commit the
   change to `app.json`. The project ID and owner name it adds are not secrets.
2. An access token from [expo.dev](https://expo.dev/settings/access-tokens), stored with
   `gh secret set EXPO_TOKEN` (paste it at the prompt).

Then run the workflow once. Its summary shows the `exp://u.expo.dev/...` link. Expo Go opens it only
when signed in to the account (or an organisation member) that owns the project.

For TestFlight or development builds later: give each build profile in `eas.json` a channel
(`preview`, `production`), set `runtimeVersion` in `app.json` to `{"policy": "fingerprint"}`, and
publish to those channels. JavaScript and asset changes can ship as updates. A new native build is
needed for an Expo SDK upgrade, a native module added or changed, or native settings in `app.json`
(permissions, plugins, icon, bundle identifier).

## CI

[`build.yml`](.github/workflows/build.yml) has two jobs. Neither uses secrets or an Apple account.

- **web** (Linux, also on pull requests): dependency check, typecheck, unit tests, web export,
  Playwright.
- **ios** (Apple silicon macOS): `expo prebuild`, a Release device build with signing off, an
  **unsigned** `.ipa` (it cannot be installed as it is), and Simulator screenshots of the inbox and
  of the demo pull request (`-openPR 12` is a launch argument for that). Artifacts are kept for 7 days.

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

## Licence

No licence yet. Dependencies keep their own licences; the Inter and JetBrains Mono fonts come from
npm packages under the SIL Open Font License.

The earlier Expo Exact version of this app is in the git history.
