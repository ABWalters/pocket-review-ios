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

// Answers the app's searches: everything is "yours", nothing awaits your review.
async function github(page, state) {
  await page.route("https://api.github.com/**", async (route) => {
    const request = route.request();
    if (state.down) return route.fulfill({ status: 500, body: "" });
    const url = new URL(request.url());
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
  const state = { down: false, delay: 0, sizes: [] };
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
