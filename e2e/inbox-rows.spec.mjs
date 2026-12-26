// The inbox rows on the web export, with the demo data: every row is the same height at phone and
// iPad sizes, through search, and beside the desk's preview. Screenshots go to test-results/shots.
import { test, expect } from "@playwright/test";

const shot = async (page, name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `test-results/shots/${name}.png` });
};

let errors = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

// The rendered height of every visible row, in order.
async function rowHeights(page) {
  const rows = page.getByTestId("pull-row");
  const count = await rows.count();
  const heights = [];
  for (let index = 0; index < count; index += 1) {
    const box = await rows.nth(index).boundingBox();
    heights.push(box.height);
  }
  return heights;
}

function expectEqualHeights(heights) {
  expect(heights.length).toBeGreaterThan(1);
  const [first] = heights;
  for (const height of heights) expect(Math.abs(height - first)).toBeLessThan(0.5);
}

test("phone: rows are one height, and your own pull request has no badge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByTestId("pull-row")).toHaveCount(20);
  expectEqualHeights(await rowHeights(page));
  // The demo's own pull request (octo-dev) has no badge; another author's does.
  const own = page.getByTestId("pull-row").filter({ hasText: "widgets #12" });
  await expect(own).toHaveCount(1);
  await expect(own).not.toContainText("octo-dev");
  await expect(page.getByTestId("pull-row").filter({ hasText: "maya-k" }).first()).toBeVisible();
  await shot(page, "home-phone");
});

test("filtered rows keep the same height", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByTestId("pull-row")).toHaveCount(20);
  await page.getByRole("textbox", { name: "Search pull requests" }).fill("a");
  await expect(page.getByTestId("pull-row").first()).toBeVisible();
  expectEqualHeights(await rowHeights(page));
  await shot(page, "home-phone-filtered");
});

test("iPad portrait: one column, rows the same height", async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto("/");
  await expect(page.getByTestId("pull-row")).toHaveCount(20);
  expectEqualHeights(await rowHeights(page));
  await shot(page, "home-ipad-portrait");
});

test("iPad landscape desk: rows are one height, and one row is picked", async ({ page }) => {
  await page.setViewportSize({ width: 1133, height: 744 });
  await page.goto("/");
  await expect(page.getByTestId("pull-row")).toHaveCount(20);
  const heights = await rowHeights(page);
  expectEqualHeights(heights);
  await expect(page.locator('[data-testid="pull-row"][aria-current="true"]')).toHaveCount(1);
  await shot(page, "home-ipad-desk");
});
