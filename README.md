# Readthrough

Read open GitHub pull requests on a phone, leave comments, and copy them for a coding agent. One
Expo (React Native) codebase runs on iOS and the web. There is no server: the app calls the GitHub
API directly with your read-only token. Without a token it shows made-up demo data.

It covers the inbox with paging and a repository filter; the Overview, Changes, Artifacts and
Comments tabs; diffs with syntax colour, where a tap on a line opens a comment under it and a tap on
another line extends the range; Change and Ask comments on lines, files, artifacts and the pull
request; a Files sheet with list and tree, filters and fold commands; one collapse or expand button
in the reading tools (hold it for Collapse viewed); Viewed marks and Markdown preview; a Markdown
reader and a sandboxed HTML viewer for artifacts; and voice comments.

From 900 px wide, the inbox has a preview beside it, and a pull request keeps its files and comments
next to the page: in one switching panel, or on both sides from 1200 px.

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

### Native proof of concept

This source-only proof of concept runs the existing React screens in a native Linux window: on the
app's offline demo data, or, in the Blood window, on your own pull requests from GitHub. The React
side ([`desktop/`](desktop)) sends a tree of rows, columns and text as JSON lines, and either of
two hosts draws it. Only Blood has text fields, so only it can take a token.

To read your own pull requests, open **Settings** (the gear), paste a
[fine-grained read-only token](https://github.com/settings/personal-access-tokens/new) with Ctrl+V
and press **Save**. The token is sent to `api.github.com` only, by the system's `curl` (which must
be installed), with certificate verification. It is kept in the desktop keyring through
`secret-tool`, or without a working keyring in `~/.config/readthrough/github-token`, readable by you
alone. **Remove** deletes it. Settings and the repository filter are kept in the same directory.

Not on the desktop: voice comments, images and video in descriptions, HTML artifacts (these are
links or a notice), and posting anything to GitHub.

| Host | Draws | Window system |
| --- | --- | --- |
| Rune (`desktop/rune-host`) | Layout and plain text | X11 |
| Blood (`desktop/blood-host`) | Also syntax colour, word highlights and line wrapping | Wayland or X11 |

#### Rune

Build on Linux x86-64 with Node 22.13 or newer, Rust and Cargo, and the system
libraries needed for Rune's X11 window. The build downloads the pinned Rune
source, npm dependencies and a checksum-pinned [QuickJS-ng](https://github.com/quickjs-ng/quickjs)
interpreter, which runs the React side. It puts the interpreter and host binary
in a new output directory; Node is only needed to build. These generated files are not part of this
source candidate.

```sh
npm ci
npm run typecheck -- --incremental false
output="$(mktemp -d)/readthrough-rune"
READTHROUGH_OUT="$output" node desktop/build.mjs
python3 desktop/verify-bridge.py "$output"
```

The bridge check launches the packaged helper away from the checkout, verifies
20 inbox rows, sends the native **Load more** press event, verifies 24 rows, then opens a pull
request and its diff and returns to the unchanged inbox.
On a Linux machine with a graphical session, launch
`"$output/readthrough-rune-host"` to open the Rune window. Xvfb can provide a
virtual X11 session for a native-window smoke test, but it does not prove
compatibility with a physical desktop or its graphics drivers. Physical-device
launch and window-close cleanup have not been verified.

#### Blood

Needs [Blood](https://github.com/anomalyco/blood) v0.0.19, Clang 19+, the libraries listed in its
`pkg/ui/README.md`, and an unpacked wgpu-native v29 release.

```sh
npm ci
out=~/.cache/readthrough-blood   # a new directory
WGPU_NATIVE=/path/to/wgpu-native READTHROUGH_HOST=blood READTHROUGH_OUT="$out" node desktop/build.mjs
desktop/blood-launch.sh "$out"
desktop/build-blood.sh "$out" test   # headless behaviour tests; needs WGPU_NATIVE
```

Gaps in Blood's `ui` on Linux, as of v0.0.19:

| Gap | Effect here |
| --- | --- |
| No horizontal scrolling, and the Wayland and X11 backends drop sideways wheel and trackpad events. | Lines wrap by default. With `READTHROUGH_WRAP=0`, the arrow keys or Shift and the wheel pan by columns. A trackpad swipe does nothing. |
| No rich text. | The host lays coloured code out as monospace columns. |
| No screen reader support on Linux. | The window is not accessible. |
| No input method under Wayland. | Text entry, such as comments, would not support CJK or compose input. |
| No line height or letter spacing. | The host breaks paragraphs into lines itself. Tightly spaced headings are a little wider than in the app. |
| No ligature switch. | Symbols are drawn one at a time, so `>=` stays two characters. |
| No dashed lines on a stretched edge. | The striped bar on removed lines is solid. |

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
4. Save it as the secret: `gh secret set EXPO_TOKEN -R ABWalters/readthrough`, then paste the
   token.

The Expo GitHub connection (EAS Workflows) is no longer used by this repository.

Runtime versions: store builds use the app version (`runtimeVersion` is `appVersion` in `app.json`), so an update reaches only builds with the same version. Expo Go needs the SDK runtime, so `app.config.js` switches to `sdkVersion` only when `READTHROUGH_EXPO_GO=1` is set. The CI publish sets it. A native change needs a new build; see [TestFlight](#testflight).

## CI

[`build.yml`](.github/workflows/build.yml) has three jobs. Only **publish** uses a secret
(`EXPO_TOKEN`). None uses an Apple account.

- **web** (Linux, also on pull requests): dependency check, typecheck, unit tests, web export,
  Playwright.
- **publish** (Linux, pushes and manual runs on `main` only, after **web**): `eas update` to the
  `expo-go` channel, with `READTHROUGH_EXPO_GO=1` so Expo Go gets its SDK runtime. Runs are queued, not cancelled, so a running publish finishes and a newer one
  publishes after it. An older waiting run is replaced. A run whose commit is no longer the newest on
  `main` skips the publish, so an old re-run cannot overwrite a newer update. It then compares the
  commit's native fingerprint with the newest finished production iOS build. If they match, it
  publishes to the `production` channel (the TestFlight app). Otherwise it warns and publishes nothing
  (see [TestFlight](#testflight)).
- **ios** (Apple silicon macOS): `expo prebuild`, a Release device build with signing off, an
  **unsigned** `.ipa` (it cannot be installed as it is), and Simulator screenshots of the inbox and
  of the demo pull request (`-openPR 12` is a launch argument for that). Artifacts are kept for 7 days.

Rapid pushes to the same branch cancel the older **web** and **ios** runs, including a macOS build
in progress. A newer run replaces it. **publish** is not cancelled this way.

## TestFlight

The `production` profile in [`eas.json`](eas.json) builds the store version. EAS raises the iOS build
number on each build, so it is stored on Expo's servers (`appVersionSource: remote`). The bundle
identifier is `dev.readthrough.app`. The app version is `1.0.0` in `app.json`.

Owner steps for the first upload, once:

1. Have an Apple Developer Program membership, and be ready to sign in with its Apple ID.
2. Merge this change to `main`. Nothing has to be committed, because EAS builds the files on disk. Merging first keeps the build the same as `main`.
3. From the repository root, run:

   ```sh
   npx testflight --profile production
   ```

   `npx testflight` runs `npx eas-cli@latest build -p ios --submit`, so the flags after it are passed to EAS. Run `npx eas-cli@latest login` first if you are not signed in to the Expo account that owns the project.

What the first run asks, in order. This is from the EAS CLI prompts; the run itself was not tried here:

- Expo sign-in, if needed. Then the Apple ID, password and two-factor code.
- Whether EAS should create and keep the iOS distribution certificate and provisioning profile. Answer yes.
- If the App Store Connect app does not exist: the app name (`Readthrough`), a SKU (any unique text, for example `readthrough-ios`) and the language. The bundle ID must be `dev.readthrough.app`.

The build runs on EAS servers, then the file is sent to App Store Connect. After Apple finishes processing it, add testers under **TestFlight** in App Store Connect.

Updates, for JavaScript and asset changes only. Every push to `main` publishes to the `production`
channel automatically, if the native code matches the newest finished production build. The `publish`
job compares the native fingerprint of the commit (`eas fingerprint:generate`) with the one in that
build (`eas build:list`), through [`scripts/production-update-gate.mjs`](scripts/production-update-gate.mjs).
If they differ, or the check fails, the job warns and publishes nothing. Then a new build is needed:

```sh
npx testflight --profile production
```

To publish by hand:

```sh
eas update --channel production --environment production --platform ios --message "what changed"
```

An update reaches only production builds with the same app version (`1.0.0`). Bump `expo.version` in `app.json` and make a new build when native code changes: an Expo module, a plugin, a permission, the icon or the bundle ID.

## Licence

No licence yet. Dependencies keep their own licences; the Inter and JetBrains Mono fonts come from
npm packages under the SIL Open Font License.

The earlier Expo Exact version of this app is in the git history.
