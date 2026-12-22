# pocket-review-ios

A small iPhone app, built with [Exact](https://github.com/expo/exact), that shows one pull
request's changes and collects review notes. All data in it is made up and lives in
`app/app.contract`; the app makes no network requests.

[GitHub Actions](.github/workflows/ios.yml) builds it on an Apple silicon runner and keeps two
artifacts for 7 days:

- `pocket-review-unsigned-ipa`: an arm64 device build. It is **unsigned**, so it cannot be
  installed on a phone as it is.
- `pocket-review-simulator-screenshot`: the app running in the iOS Simulator.

Exact and Xcode versions are pinned in the workflow.

## Run locally

With the `exact` command [installed](https://exact.expo.dev/docs/start.md):

```sh
cd app
exact check ios
exact test
```

## Why not `exact build ios --profile app-drop`

That command stamps an app onto a prebuilt host. At the pinned Exact commit the host does not
link `copyText`, images or custom font stacks, which this app uses (see
`exact build ios --profile app-drop --plan --json`). The workflow uses Exact's per-app
`toolchain/mobile_worker.py ios-payload` instead. Exact describes its output as a preview payload
for an external signing service; it is not an App Store package.

## Later: signing and TestFlight

Not set up. According to [Export a mobile package](https://exact.expo.dev/docs/store.md) and the
pinned source (none of this has been run here):

1. **Apple Developer Program** membership.
2. **A real bundle ID.** `com.example.pocketreview` is a placeholder that Exact refuses for store
   input. Register one and set `app.id` (or `host.ios.bundleId`) in `app/app.json`.
3. **Icon and privacy manifest:** an opaque 1024×1024 PNG and a reviewed `PrivacyInfo.xcprivacy`.
4. **Signing material:** an Apple Distribution certificate with its private key, and an App Store
   provisioning profile for the bundle ID.
5. **Build the store input:** `mobile_worker.py ios app --icon … --privacy …` writes
   `App.xcarchive` and prints an approval digest.
6. **Sign and export:** `exact release ios --store-input … --expect <digest> --out …`, with
   `EXACT_APPLE_TEAM`, `EXACT_APPLE_PROFILE` and `EXACT_STORE_CERT_SHA256` set and the identity in
   the keychain.
7. **Upload:** Exact stops before upload. Use `xcrun altool` or Transporter with an App Store
   Connect API key, or prepare EAS Submit files with `exact release ios --eas …`. Also create the
   app record in App Store Connect first.

Suggested GitHub secret names (our choice, not Exact's), to be kept in a protected environment:
`IOS_DIST_CERT_P12_BASE64`, `IOS_DIST_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`,
`APPLE_TEAM_ID`, `ASC_API_KEY_ID`, `ASC_API_ISSUER_ID`, `ASC_API_KEY_P8_BASE64`.

## Licence

No licence yet.
