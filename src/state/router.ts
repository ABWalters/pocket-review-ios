// Moving between screens on iOS and Android: Expo Router's native stack. Screens name places
// with the web's hash addresses, and `#/pr/…` is the route `/pr/…`.
import { router, type Href } from "expo-router";
import { parseRoute } from "../domain/route.ts";

export function navigate(href: string): void {
  const route = parseRoute(href);
  const address = href.slice(1);
  if (route.page === "list") router.dismissTo(address as Href);
  else if (route.page === "settings") router.push("/settings");
  // A pull request's tabs and artifacts change the screen on top instead of stacking more.
  else if (router.canDismiss()) {
    const path = address.slice("/pr/".length).split("?")[0]!.split("/").map(decodeURIComponent);
    router.setParams({ path, compose: route.compose ? "1" : undefined });
  } else router.push(address as Href);
}
