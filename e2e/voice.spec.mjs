// Voice comments on the web export, with Chromium's fake microphone and a stand-in for OpenAI.
import { test, expect } from "@playwright/test";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

test("records, sends the audio to OpenAI only, and inserts the text", async ({ page }) => {
  let upload;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("https://api.openai.com/**", (route) => {
    const request = route.request();
    upload = { auth: request.headers().authorization, body: request.postData() ?? "" };
    return route.fulfill({
      json: { text: "Cap the delay." },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/#/settings");
  const key = "OpenAI key, for voice comments";
  await page.getByRole("textbox", { name: key }).fill("made-up-key");
  await page.getByRole("button", { name: `Save ${key}` }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.goto("/#/pr/acme~widgets~12/notes");
  await page.getByRole("button", { name: "Add general comment" }).click();
  await page.getByRole("button", { name: "Dictate a comment" }).click();
  await expect(page.getByRole("button", { name: "Stop and transcribe" })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "test-results/shots/21-recording.png" });
  await page.getByRole("button", { name: "Stop and transcribe" }).click();
  await expect(page.getByRole("textbox", { name: "Comment text" })).toHaveValue("Cap the delay.");
  await expect(page.getByText(/From voice, 0:0/)).toBeVisible();
  expect(upload.auth).toBe("Bearer made-up-key");
  expect(upload.body).toContain("gpt-transcribe");
  expect(errors).toEqual([]);
});
