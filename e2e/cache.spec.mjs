// The saved copy against a mocked GitHub. The token is made up and nothing leaves the machine.
import { test, expect } from "@playwright/test";

const TOKEN = "made-up-token";
const pulls = Array.from({ length: 45 }, (_, i) => ({
  number: 100 + i,
  title: `Change number ${100 + i}`,
  url: "",
  updatedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  author: { login: "octo", __typename: "User" },
  repository: { nameWithOwner: "o/r" },
})).reverse();

// Pull request 144, by the REST paths the app reads.
function pullPart(path, state) {
  state.paths.push(path);
  if (path.endsWith("/pulls/144")) {
    return {
      number: 144, title: "Change number 144", html_url: "", body: "Saved body.", labels: [],
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", user: { login: "octo" },
      draft: false, head: { sha: "abc1234", ref: "topic" }, base: { sha: "def5678", ref: "main" },
    };
  }
  if (path.endsWith("/files")) {
    return [{ filename: "a.ts", status: "modified", additions: 1, deletions: 0, patch: "@@ -1 +1 @@\n+saved line" }];
  }
  if (path.endsWith("/check-runs")) return { check_runs: [] };
  if (path.endsWith("/status")) return { statuses: [] };
  return [];
}

// Answers the app's searches: everything is "yours", nothing awaits your review.
async function github(page, state) {
  await page.route("https://api.github.com/**", async (route) => {
    const request = route.request();
    if (state.down) return route.fulfill({ status: 500, body: "" });
    const url = new URL(request.url());
    if (url.pathname.startsWith("/repos/o/r/")) {
      const json = pullPart(url.pathname, state);
      if (url.pathname.endsWith("/pulls/144")) await new Promise((done) => setTimeout(done, state.pullDelay ?? 0));
      return route.fulfill({ json });
    }
    if (url.pathname === "/user") return route.fulfill({ json: { login: "octo" } });
    if (url.pathname === "/search/issues") {
      const total = url.searchParams.get("q").includes("author:@me") ? pulls.length : 0;
      return route.fulfill({ json: { total_count: total, items: [] } });
    }
    const { variables } = request.postDataJSON();
    const sizes = [...request.postDataJSON().query.matchAll(/first: (\d+)/g)].map((m) => Number(m[1]));
    const data = {};
    sizes.forEach((size, i) => {
      const all = variables[`q${i}`].includes("author:@me") ? pulls : [];
      const at = Number(variables[`c${i}`] ?? 0);
      state.sizes.push(size);
      data[`s${i}`] = {
        issueCount: all.length,
        pageInfo: { hasNextPage: at + size < all.length, endCursor: String(at + size) },
        nodes: all.slice(at, at + size),
      };
    });
    await new Promise((resolve) => setTimeout(resolve, state.delay));
    await route.fulfill({ json: { data } });
  });
}

test("shows the saved list at once, keeps it when a refresh fails, and clears it", async ({ page }) => {
  const state = { down: false, delay: 0, sizes: [], paths: [] };
  await github(page, state);
  await page.addInitScript((token) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("pocket-review:secret:github-token", token);
  }, TOKEN);
  await page.goto("/");
  await expect(page.getByText(/^45 open/)).toBeVisible();
  await expect(page.getByTestId("pull-row")).toHaveCount(20);
  expect(state.sizes.slice(0, 2)).toEqual([20, 20]);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.getByTestId("pull-row")).toHaveCount(40);
  await page.getByRole("textbox", { name: "Search pull requests" }).fill("10");
  await expect(page.getByText("11 of 45 match")).toBeVisible();

  state.delay = 3000;
  await page.reload();
  await expect(page.getByTestId("pull-row")).toHaveCount(40, { timeout: 1500 });
  await expect(page.getByText(/refreshing…/)).toBeVisible();
  await expect(page.getByText(/updated/)).toBeVisible();
  await expect(page.getByTestId("pull-row")).toHaveCount(40);

  state.down = true;
  await page.reload();
  await expect(page.getByText("Could not refresh. This list is the saved one.")).toBeVisible();
  await expect(page.getByTestId("pull-row")).toHaveCount(40);

  const saved = await page.evaluate(() => Object.entries({ ...localStorage }));
  const cached = saved.filter(([key]) => key.startsWith("cache:"));
  expect(cached.length).toBeGreaterThan(1);
  expect(JSON.stringify(cached)).not.toContain(TOKEN);
  await page.goto("/#/settings");
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("cache:"))))
    .toEqual([]);
});

test("opens a saved pull request at once and downloads its diff only once", async ({ page }) => {
  const state = { down: false, delay: 0, sizes: [], paths: [] };
  await github(page, state);
  await page.addInitScript((token) => localStorage.setItem("pocket-review:secret:github-token", token), TOKEN);
  await page.goto("/#/pr/o~r~144/changes");
  await expect(page.getByText("saved line")).toBeVisible();
  state.paths = [];
  await page.reload();
  await expect(page.getByText("saved line")).toBeVisible({ timeout: 1500 });
  await expect.poll(() => state.paths.some((path) => path.endsWith("/reviews"))).toBe(true);
  expect(state.paths.filter((path) => path.endsWith("/files"))).toEqual([]);

  state.down = true;
  await page.reload();
  await expect(page.getByText(/Could not refresh, showing the saved copy/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("saved line")).toBeVisible();
});

// Makes every saved copy two minutes old.
const age = (page) =>
  page.evaluate(() => {
    for (const [key, text] of Object.entries({ ...localStorage })) {
      if (!key.startsWith("cache:") || key === "cache:index") continue;
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(text), at: Date.now() - 120_000 }));
    }
  });

test("reads a saved inbox once when they are over a minute old", async ({ page }) => {
  const state = { down: false, delay: 0, sizes: [], paths: [] };
  await github(page, state);
  await page.addInitScript((token) => localStorage.setItem("pocket-review:secret:github-token", token), TOKEN);
  await page.goto("/");
  await expect(page.getByText(/^45 open/)).toBeVisible();
  await age(page);
  state.sizes = [];
  state.delay = 500;
  await page.reload();
  await expect(page.getByText(/refreshing…/)).toBeVisible();
  await expect(page.getByText(/updated just now/)).toBeVisible();
  await page.waitForTimeout(1500);
  // Two searches of 20 for the rows, and two of 100 for the light list.
  expect(state.sizes.sort((a, b) => a - b)).toEqual([20, 20, 100, 100]);
});

// The artifacts must be read once however they were saved, also when they arrive before the pull
// request does.
for (const [saved, change] of [
  ["no artifact list", () => null],
  ["an artifact list older than it", (entry) => ({ ...entry, at: entry.at - 60_000 })],
  ["an artifact list newer than it", (entry) => ({ ...entry, at: entry.at + 60_000 })],
]) {
  test(`reads a saved pull request and its artifacts once, with ${saved}`, async ({ page }) => {
    const state = { down: false, delay: 0, sizes: [], paths: [] };
    await github(page, state);
    await page.addInitScript((token) => localStorage.setItem("pocket-review:secret:github-token", token), TOKEN);
    await page.goto("/#/pr/o~r~144/changes");
    const artifacts = () =>
      page.evaluate(() => Object.keys(localStorage).find((key) => key.startsWith("cache:artifacts:")));
    await expect.poll(artifacts).toBeTruthy();
    const key = await artifacts();
    await page.goto("about:blank");
    await page.goto("/#/settings");
    await age(page);
    const entry = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
    await page.evaluate(
      ([key, next]) =>
        next ? localStorage.setItem(key, JSON.stringify(next)) : localStorage.removeItem(key),
      [key, change(entry)],
    );
    await page.goto("about:blank");
    state.paths = [];
    state.pullDelay = 500;
    await page.goto("/#/pr/o~r~144/changes");
    await expect.poll(() => state.paths.some((path) => path.endsWith("/reviews"))).toBe(true);
    await page.waitForTimeout(1500);
    expect(state.paths.filter((path) => path.endsWith("/pulls/144"))).toHaveLength(1);
    expect(state.paths.filter((path) => path.endsWith("/artifacts"))).toHaveLength(1);
  });
}
