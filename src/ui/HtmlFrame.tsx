// An untrusted page in its own web view: no bridge to the app (no onMessage), no stored data or
// cookies, the network blocked by the page's policy, and every navigation refused.
import { WebView } from "react-native-webview";
import { sandboxDocument } from "../domain/artifact-html.ts";

export function HtmlFrame({ title, html }: { title: string; html: string }) {
  return (
    <WebView
      accessibilityLabel={title}
      source={{ html: sandboxDocument(html), baseUrl: "about:blank" }}
      // "*" so that every address reaches the check below; an address outside this list would be
      // handed to the system browser instead.
      originWhitelist={["*"]}
      onShouldStartLoadWithRequest={(request: { url: string }): boolean => request.url === "about:blank"}
      onOpenWindow={(): void => {}}
      javaScriptEnabled
      javaScriptCanOpenWindowsAutomatically={false}
      setSupportMultipleWindows={false}
      domStorageEnabled={false}
      incognito
      cacheEnabled={false}
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      allowFileAccess={false}
      allowsLinkPreview={false}
      dataDetectorTypes="none"
      mediaCapturePermissionGrantType="deny"
      geolocationEnabled={false}
      style={{ flex: 1 }}
    />
  );
}
