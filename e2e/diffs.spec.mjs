// How the diff reads: word marks in code, tracked changes in Markdown, and the switch back.
import { test, expect } from "@playwright/test";

const CHANGES = "/#/pr/acme~widgets~12/changes";
const shot = async (page, name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `test-results/shots/${name}.png` });
};

let errors = [];
test.beforeEach(async ({ page, context }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

const doc = (page, side, number) => page.getByTestId(`line-docs/retries.md-${side}-${number}`);

async function add(page, text) {
  await page.getByRole("textbox", { name: "Comment text" }).fill(text);
  await page.getByRole("button", { name: "Add", exact: true }).click();
}

test("merged prose takes comments on the new and on the old lines", async ({ page }) => {
  await page.goto(CHANGES);
  await expect(page.getByTestId("line-src/retry.ts-additions-2")).toBeVisible();
  await shot(page, "30-code");
  await doc(page, "additions", 3).scrollIntoViewIfNeeded();
  await expect(doc(page, "additions", 3)).toContainText("any error a 5xx");
  await shot(page, "31-markdown-merged");

  await doc(page, "additions", 3).click();
  await add(page, "Name the statuses.");
  await doc(page, "deletions", 3).click();
  await expect(page.getByText(/Comment on removed line 3$/)).toBeVisible();

  await shot(page, "32-old-line-selected");
  await add(page, "The old wording was wrong.");
  await expect(page.getByTestId("note").filter({ visible: true })).toHaveCount(2);

  await page.getByRole("button", { name: "Copy", exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("docs/retries.md:L3 @1a2b3c4\n> Deliveries are retried when the receiver answers with a 5xx status.\n");
  expect(copied).toContain("docs/retries.md:L3 (removed) @1a2b3c4\n> Deliveries are retried when the receiver answers with any error status.\n");
  expect(errors).toEqual([]);
});

test("the view switch shows old and new lines apart, with their comments", async ({ page }) => {
  await page.goto(CHANGES);
  await doc(page, "deletions", 3).click();
  await add(page, "Keep me.");
  // The top row hides on scrolling down and returns on scrolling up.
  await page.mouse.move(195, 420);
  await page.mouse.wheel(0, -400);
  await page.getByRole("button", { name: "View settings" }).click();
  await page.getByRole("switch", { name: /Merge changed lines/ }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(doc(page, "additions", 3)).not.toContainText("any error a 5xx");
  await expect(doc(page, "deletions", 3)).toContainText("any error status");
  await expect(page.getByTestId("note").filter({ visible: true })).toContainText("Keep me.");
  await doc(page, "additions", 3).scrollIntoViewIfNeeded();
  await shot(page, "33-markdown-apart");
  expect(errors).toEqual([]);
});

test("dims noise, marks a move and opens a folded hunk", async ({ page }) => {
  await page.goto(CHANGES);
  const folded = page.getByRole("button", { name: /^Imports only/ });
  await folded.scrollIntoViewIfNeeded();
  await expect(page.getByText("Only spacing or line breaks changed")).toBeVisible();
  await expect(page.getByText("Moved from line 40, unchanged")).toBeVisible();
  const imported = page.getByTestId("line-src/retry.ts-additions-36");
  await expect(imported).toBeHidden();
  await shot(page, "34-quiet-folded");
  await folded.click();
  await expect(imported).toContainText("verify");
  await page.getByText("Moved from line 40, unchanged").scrollIntoViewIfNeeded();
  await shot(page, "35-quiet-open");

  // A comment keeps its hunk open, so it cannot be folded out of sight.
  await imported.click();
  await add(page, "Is verify used?");
  await expect(folded).toBeDisabled();
  await expect(page.getByTestId("note").filter({ visible: true })).toContainText("Is verify used?");

  await page.getByRole("button", { name: /^Files,/ }).click();
  await page.getByRole("dialog").getByText("pnpm-lock.yaml").click();
  await expect(page.getByRole("button", { name: /^Generated or lock file/ })).toBeVisible();
  await shot(page, "36-lockfile");
  expect(errors).toEqual([]);
});
