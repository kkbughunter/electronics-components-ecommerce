import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(
  modulePath ? pathToFileURL(modulePath).href : "playwright"
);
const baseURL = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
  headless: true,
});

try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5_000);
  let loginPayload;

  await page.route("**/auth/login", async (route) => {
    loginPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: {} }),
    });
  });

  await page.goto(`${baseURL}/login`);
  assert.equal(
    await page.getByText("Keep me logged in on this device", { exact: true }).count(),
    0,
    "persistent login control is hidden",
  );

  await page.locator('input[name="email"]').fill("maker@example.com");
  await page.locator('input[name="password"]').fill("secret-password");
  const loginResponse = page.waitForResponse("**/auth/login");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await loginResponse;

  assert.equal(
    loginPayload?.rememberMe,
    true,
    "password login always requests a persistent session",
  );
} finally {
  await browser.close();
}
