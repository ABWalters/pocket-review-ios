// Swiping between a pull request's tabs, with real touch events, and what it must not disturb.
import { test, expect } from "@playwright/test";

const PR = "/#/pr/acme~widgets~12";

let errors = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
});

// Waits for the pull request, so that a first swipe has something to move.
async function open(page, path = PR) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: /Retry webhook/ }).first()).toBeVisible();
}

// One finger from a point, moved in steps. `hold` runs before it lifts.
async function swipe(page, { x, y }, dx, dy = 0, hold) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, at) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x: x + dx * at, y: y + dy * at }] });
  await send("touchStart", 0);
  for (let step = 1; step <= 12; step++) {
    await send("touchMove", step / 12);
    await page.waitForTimeout(16);
  }
  if (hold) await hold();
  await send("touchEnd");
  await cdp.detach();
  await page.waitForTimeout(450);
}
const left = (page) => swipe(page, { x: 320, y: 500 }, -250);
const right = (page) => swipe(page, { x: 70, y: 500 }, 250);
const selected = (page) => page.getByRole("tab", { selected: true });
const scrolled = (page) => page.getByTestId("pull-scroll").evaluate((node) => node.scrollTop);
const centre = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("swipes through the tabs in order, without wrapping round", async ({ page }) => {
  await open(page);
  await expect(selected(page)).toHaveAccessibleName(/^Overview/);
  await right(page);
  await expect(selected(page)).toHaveAccessibleName(/^Overview/);
  for (const tab of ["Changes", "Artifacts", "Notes", "Notes"]) {
    await left(page);
    await expect(selected(page)).toHaveAccessibleName(new RegExp(`^${tab}`));
  }
  await expect(page).toHaveURL(/\/notes$/);
  await right(page);
  await expect(selected(page)).toHaveAccessibleName(/^Artifacts/);
  expect(errors).toEqual([]);
});

test("the next tab and the highlight follow the finger, and a short drag goes back", async ({ page }) => {
  await open(page);
  const highlight = page.getByTestId("tab-highlight");
  const start = (await highlight.boundingBox()).x;
  await swipe(page, { x: 320, y: 500 }, -90, 0, async () => {
    await expect(page.getByText("Collapse all")).toBeVisible();
    expect((await highlight.boundingBox()).x).toBeGreaterThan(start + 8);
    await page.screenshot({ path: "test-results/shots/23-mid-swipe.png" });
  });
  await expect(selected(page)).toHaveAccessibleName(/^Overview/);
  await expect.poll(async () => Math.abs((await highlight.boundingBox()).x - start)).toBeLessThan(2);
});

test("keeps each tab's scroll position, through a vertical drag and the artifact reader", async ({ page }) => {
  await open(page);
  await swipe(page, { x: 200, y: 600 }, -20, -300);
  await expect(page).toHaveURL(/widgets~12$/);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(100);
  await page.waitForTimeout(500);
  const overview = await scrolled(page);
  await left(page);
  expect(await scrolled(page)).toBe(0);
  await left(page);
  await page.getByRole("link", { name: /Review summary/ }).click();
  await expect(page.getByText("The retry helper is correct.")).toBeVisible();
  await left(page);
  await expect(page).toHaveURL(/artifacts\/\d+$/);
  await page.getByRole("button", { name: "Back to artifacts" }).click();
  await right(page);
  await right(page);
  await expect(selected(page)).toHaveAccessibleName(/^Overview/);
  expect(await scrolled(page)).toBe(overview);
  expect(errors).toEqual([]);
});

test("leaves taps, line ranges, sheets, the composer and the screen edge alone", async ({ page }) => {
  await open(page, `${PR}/changes`);
  const line = (number) => page.getByTestId(`line-src/retry.ts-additions-${number}`);
  await line(2).tap();
  await line(4).tap();
  const range = page.getByRole("button", { name: "Clear selection, Lines 2–4" });
  await expect(range).toBeVisible();
  await left(page);
  await right(page);
  await expect(range).toBeVisible();

  await page.getByRole("button", { name: "Add note on selection" }).click();
  await left(page);
  await expect(selected(page)).toHaveAccessibleName(/^Changes/);
  await page.getByRole("button", { name: "Cancel" }).click();
  await range.click();

  await page.getByRole("button", { name: /^Files,/ }).click();
  await left(page);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(selected(page)).toHaveAccessibleName(/^Changes/);

  // An editor of a saved note, too.
  await line(2).tap();
  await page.getByRole("button", { name: "Add note on selection" }).click();
  await page.getByRole("textbox", { name: "Note text" }).fill("Cap it.");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Note text" }).blur();
  await left(page);
  await expect(selected(page)).toHaveAccessibleName(/^Changes/);
  await page.getByRole("button", { name: "Cancel" }).click();

  await swipe(page, { x: 8, y: 500 }, 250);
  await expect(selected(page)).toHaveAccessibleName(/^Changes/);
  expect(errors).toEqual([]);
});

test("scrolls wide code sideways instead of switching tabs", async ({ page }) => {
  await open(page, `${PR}/changes`);
  await page.getByRole("button", { name: "View settings" }).click();
  await page.getByRole("switch", { name: /wrap/i }).click();
  await page.getByRole("button", { name: "Done" }).click();
  const code = page.getByTestId("line-src/retry.ts-additions-2");
  await code.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const offset = () =>
    code.evaluate((node) => {
      let at = node;
      while (at && !(at.scrollWidth > at.clientWidth + 1 && getComputedStyle(at).overflowX !== "visible")) at = at.parentElement;
      return at?.scrollLeft;
    });
  const { y } = await centre(code);
  await swipe(page, { x: 330, y }, -220);
  expect(await offset()).toBeGreaterThan(50);
  await expect(selected(page)).toHaveAccessibleName(/^Changes/);
});
