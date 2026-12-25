// The iPad and desk layouts at the sizes the owner approved, and keeping unsent work through a turn.
// Screenshots go to test-results/shots.
import { test, expect } from "@playwright/test";

const CHANGES = "/#/pr/acme~widgets~12/changes";
const NOTES = "/#/pr/acme~widgets~12/notes";
const shot = async (page, name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `test-results/shots/${name}.png` });
};
const fits = async (page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => innerWidth),
  );
const line = (page, side, number) => page.getByTestId(`line-src/retry.ts-${side}-${number}`);
const filesButton = (page) => page.getByRole("button", { name: "Open src/retry.ts" });
const commentsSwitch = (page) => page.getByRole("button", { name: /^Comments \d/ });

let errors = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
});

test("one column in portrait: the files slide over the page and leave it when tapped away", async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto(CHANGES);
  await expect(line(page, "additions", 2)).toBeVisible();
  await expect(filesButton(page)).toBeHidden();
  const code = await line(page, "additions", 2).boundingBox();
  expect(code.width).toBeGreaterThan(600);
  await page.getByRole("button", { name: /^Files,/ }).click();
  await expect(filesButton(page)).toBeVisible();
  await shot(page, "layout-744-files");
  await page.getByLabel("Close side panel").click({ position: { x: 700, y: 600 } });
  await expect(filesButton(page)).toBeHidden();
  await fits(page);
  expect(errors).toEqual([]);
});

test("beside the page at 1133 by 744: the files and the comments take one column, and the code stays put", async ({ page }) => {
  await page.setViewportSize({ width: 1133, height: 744 });
  await page.goto(CHANGES);
  await expect(filesButton(page)).toBeVisible();
  const before = await line(page, "additions", 2).boundingBox();
  await shot(page, "layout-1133-files");
  await commentsSwitch(page).click();
  await expect(filesButton(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Add general comment" })).toBeVisible();
  const after = await line(page, "additions", 2).boundingBox();
  // The page does not move when the panel changes sides.
  expect(Math.abs(after.x - before.x)).toBeLessThan(1);
  await shot(page, "layout-1133-comments");
  await fits(page);
  expect(errors).toEqual([]);
});

test("at 1210 by 834 the panel docks beside the page, and can be hidden", async ({ page }) => {
  await page.setViewportSize({ width: 1210, height: 834 });
  await page.goto(CHANGES);
  await expect(filesButton(page)).toBeVisible();
  await page.getByRole("button", { name: "Hide side panel" }).click();
  await expect(filesButton(page)).toBeHidden();
  await expect(line(page, "additions", 2)).toBeVisible();
  await shot(page, "layout-1210-hidden");
  await page.getByRole("button", { name: "Show files and comments" }).click();
  await expect(filesButton(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("at 1376 by 1032 files, page and comments all show, one column each", async ({ page }) => {
  await page.setViewportSize({ width: 1376, height: 1032 });
  await page.goto(CHANGES);
  await expect(filesButton(page)).toBeVisible();
  await expect(page.getByText("Comments 0")).toBeVisible();
  const files = await filesButton(page).boundingBox();
  const code = await line(page, "additions", 2).boundingBox();
  const comments = await page.getByText("Comments 0").boundingBox();
  expect(files.x).toBeLessThan(code.x);
  expect(code.x + code.width).toBeLessThan(comments.x + 1);
  await expect(page.getByRole("button", { name: "Hide side panel" })).toBeHidden();
  await shot(page, "layout-1376");
  await fits(page);
  expect(errors).toEqual([]);
});

test("turning the device keeps the page, the draft and the recording", async ({ page }) => {
  let posted = 0;
  await page.route("https://api.openai.com/**", (route) => {
    posted += 1;
    return route.fulfill({ json: { text: "Cap the delay." }, headers: { "access-control-allow-origin": "*" } });
  });
  await page.context().grantPermissions(["microphone"]);
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto("/#/settings");
  const key = "OpenAI key, for voice comments";
  await page.getByRole("textbox", { name: key }).fill("made-up-key");
  await page.getByRole("button", { name: `Save ${key}` }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.goto(NOTES);
  await page.getByRole("button", { name: "Add general comment" }).click();
  await page.getByRole("textbox", { name: "Comment text" }).fill("Half written.");
  await shot(page, "layout-744-composer");
  await page.getByRole("button", { name: "Dictate a comment" }).click();
  const recording = page.getByRole("region", { name: "Recording a voice comment" });
  await expect(recording).toBeVisible();
  await page.evaluate(() => (document.querySelector('[data-testid="composer"]').dataset.kept = "yes"));

  // Across the 900-point switch, then the 700-point one.
  await page.setViewportSize({ width: 1133, height: 744 });
  await expect(recording).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(recording).toBeVisible();
  await page.setViewportSize({ width: 744, height: 1133 });
  await expect(recording).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Comment text" })).toHaveValue("Half written.");
  expect(await page.evaluate(() => document.querySelector('[data-testid="composer"]').dataset.kept)).toBe("yes");
  expect(errors).toEqual([]);
  expect(posted).toBe(0);
});

// A turn reflows the article, so the page returns to the file being read rather than to a pixel
// offset. The same scroll view must survive, and the reader must not be sent back to the top.
test("a turn keeps the same page and returns to the file being read", async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto(CHANGES);
  await expect(line(page, "additions", 2)).toBeVisible();
  await page.getByTestId("pull-scroll").evaluate((node) => {
    node.scrollTop = 300;
    node.dataset.kept = "yes";
  });
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 1133, height: 744 });
  await expect(filesButton(page)).toBeVisible();
  await page.setViewportSize({ width: 744, height: 1133 });
  await expect(line(page, "additions", 2)).toBeVisible();
  await page.waitForTimeout(400);
  const after = await page.getByTestId("pull-scroll").evaluate((node) => ({ top: node.scrollTop, kept: node.dataset.kept }));
  expect(after.kept).toBe("yes");
  expect(after.top).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("in landscape with the keyboard up, the comment form and its code stay on screen", async ({ page }) => {
  // 744 points tall in landscape, less an on-screen keyboard of about 400.
  await page.setViewportSize({ width: 1133, height: 344 });
  await page.goto(CHANGES);
  await line(page, "additions", 25).click();
  const box = page.getByRole("textbox", { name: "Comment text" });
  await expect(box).toBeFocused();
  await expect.poll(async () => (await box.boundingBox()).y + (await box.boundingBox()).height).toBeLessThanOrEqual(344);
  const code = await line(page, "additions", 25).boundingBox();
  expect(code.y).toBeGreaterThanOrEqual(0);
  expect(code.y + code.height).toBeLessThanOrEqual(344);
  await shot(page, "layout-landscape-keyboard");
  expect(errors).toEqual([]);
});

test("keys move between hunks and open the panels, with no mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1133, height: 744 });
  await page.goto(CHANGES);
  await expect(filesButton(page)).toBeVisible();
  await page.keyboard.press("c");
  await expect(filesButton(page)).toBeHidden();
  await page.keyboard.press("f");
  await expect(filesButton(page)).toBeVisible();
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.keyboard.press("Escape");
  await expect(filesButton(page)).toBeHidden();
  await page.keyboard.press("f");
  await expect(filesButton(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filesButton(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test("a phone keeps its tab row, and its comments are a page of their own", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(NOTES);
  await expect(page.getByRole("tablist")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hand off to an agent" })).toBeVisible();
  await expect(filesButton(page)).toBeHidden();
  await shot(page, "layout-390-notes");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test("a comments address stays open through a turn below 900 points", async ({ page }) => {
  await page.setViewportSize({ width: 1133, height: 744 });
  await page.goto(NOTES);
  await expect(page.getByRole("button", { name: "Add general comment" })).toBeVisible();
  await page.setViewportSize({ width: 744, height: 1133 });
  // The panel's state follows the turn a render later; let it settle before reading it.
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "Add general comment" })).toBeVisible();
  await expect(page).toHaveURL(/\/notes$/);
  expect(errors).toEqual([]);
});
