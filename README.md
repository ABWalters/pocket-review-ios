# Pocket Review

Read open GitHub pull requests on a phone, leave comments, and copy them for a coding agent. One
Expo (React Native) codebase runs on iOS and the web. There is no server: the app calls the GitHub
API directly with your read-only token. Without a token it shows made-up demo data.

It covers the inbox with paging and a repository filter; the Overview, Changes, Artifacts and
Comments tabs; diffs with syntax colour, where a tap on a line opens a comment under it and a tap on
another line extends the range; Change and Ask comments on lines, files, artifacts and the pull
request; a Files sheet with list and tree, filters and fold commands; one collapse or expand button
in the reading tools (hold it for Collapse viewed); Viewed marks and Markdown preview; a Markdown
reader and a sandboxed HTML viewer for artifacts; and voice comments.

Added lines have a solid edge bar and `+`, removed lines a striped bar and `−`, and the changed words
are highlighted. In Markdown and other prose, an old and a new paragraph that are alike share one
row with tracked changes; the lower, red line number selects the removed lines. **View settings**
can show them apart. Changes that only move whitespace or line breaks are dimmed (in Python, YAML
and other files where spacing matters, only trailing spaces count), moved blocks are marked, and
import-only and lock file hunks start folded. All of it is worked out on the device from the patch
text.

## Set up

Open **Settings** in the app and paste:

- A **GitHub token**: a [fine-grained token](https://github.com/settings/personal-access-tokens/new)
  with read-only **Pull requests**, **Contents** and **Commit statuses**, and a short expiry.
- Optionally an **OpenAI key** for voice comments.

## Where your data goes

| What | iOS | Web |
| --- | --- | --- |
| Token and key | Keychain, this device only | `localStorage`, **unencrypted** |
| Comments, Viewed marks, settings | SQLite on the device | `localStorage` |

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
| Comments do not sync between devices. | They are stored on each device. |
| On iOS, artifact text is quoted a block at a time. | React Native does not report selected text. |
| No swipe between a pull request's tabs, and no swipe-back out of an artifact. | Not built. |
| Dictated text is not shaded; Undo removes it. | React Native text inputs cannot shade a range. |
| Syntax colour is per line. | A small tokenizer, so multi-line comments and strings are not tracked. |
| No tablet side panel. | The layout is a single column up to 680 px. |

## Code

- `src/domain`: pure logic (patch parsing, reading order, filters, comments, feedback text), no UI.
- `src/github`, `src/openai`: the two outside services. `src/demo` implements the GitHub one.
- `src/storage`, `src/platform`: per-platform files (`*.web.ts` for browsers).
- `src/ui`, `src/screens`: React Native components.
- `src/app`: iOS and Android routes for Expo Router's native stack. The web build starts at
  `src/entry.web.tsx` and routes by URL hash, so it can be served as static files.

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

Updates for this project are published with `eas update` to the `expo-go` channel. Open it in Expo
Go, signed in to the account that owns the Expo project, with:

```
exp://u.expo.dev/f80e2383-fc88-4eef-b35f-2eb8201eec3d?runtime-version=exposdk%3A58.0.0&channel-name=expo-go
```

Every push to `main` publishes an update from the `publish` job in
[`build.yml`](.github/workflows/build.yml). It runs after the web checks and does not wait for the
macOS build. It reads the repository secret `EXPO_TOKEN`. Without that secret the job skips with a
notice and nothing is published.

Owner setup, once:

1. Open [access tokens for `abwalters`](https://expo.dev/accounts/abwalters/settings/access-tokens)
   (Expo account settings, **Access tokens**). You must be an Owner or Admin of the account.
2. Create a **robot user** with the **Developer** role. Robot users cannot sign in and can only
   use a token. Developer can release updates. If the `expo-go` channel is protected, give the
   robot the **Release Manager** role instead ([protected resources](https://docs.expo.dev/eas/protected-resources.md)).
3. Create an access token for the robot user and copy it. Treat it like a password: it can publish
   to this account's projects.
4. Save it as the secret: `gh secret set EXPO_TOKEN -R ABWalters/pocket-review-ios`, then paste the
   token.

The Expo GitHub connection (EAS Workflows) is no longer used by this repository.

For TestFlight or development builds later: give each build profile in `eas.json` a channel
(`preview`, `production`), and give those builds the `fingerprint` runtime version while the Expo Go
channel keeps `sdkVersion` (an `app.config.js` can choose by environment variable). JavaScript and
asset changes can ship as updates. A new native build is needed for an Expo SDK upgrade, a native
module added or changed, or native settings in `app.json` (permissions, plugins, icon, bundle
identifier).

## CI

[`build.yml`](.github/workflows/build.yml) has three jobs. Only **publish** uses a secret
(`EXPO_TOKEN`). None uses an Apple account.

- **web** (Linux, also on pull requests): dependency check, typecheck, unit tests, web export,
  Playwright.
- **publish** (Linux, pushes and manual runs on `main` only, after **web**): `eas update` to the
  `expo-go` channel. Runs are queued, not cancelled, so a running publish finishes and a newer one
  publishes after it. An older waiting run is replaced. A run whose commit is no longer the newest on
  `main` skips the publish, so an old re-run cannot overwrite a newer update.
- **ios** (Apple silicon macOS): `expo prebuild`, a Release device build with signing off, an
  **unsigned** `.ipa` (it cannot be installed as it is), and Simulator screenshots of the inbox and
  of the demo pull request (`-openPR 12` is a launch argument for that). Artifacts are kept for 7 days.

Rapid pushes to the same branch cancel the older **web** and **ios** runs, including a macOS build
in progress. A newer run replaces it. **publish** is not cancelled this way.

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
