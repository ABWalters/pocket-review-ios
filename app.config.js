// app.json is the base config. This file only changes the runtime version for Expo Go.
//
// Expo Go loads updates for the runtime `exposdk:<SDK>`, so the CI publish to the `expo-go`
// channel sets READTHROUGH_EXPO_GO=1. Every other build and update, including TestFlight builds
// and `eas update --channel production`, uses the app version from app.json (`appVersion`).
// Expo Go ignores app.json's runtime, so do not set READTHROUGH_EXPO_GO on store builds.
module.exports = ({ config }) => ({
  ...config,
  ...(process.env.READTHROUGH_EXPO_GO === "1" ? { runtimeVersion: { policy: "sdkVersion" } } : {}),
});
