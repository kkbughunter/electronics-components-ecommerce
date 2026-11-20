import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : "playwright");
const baseURL = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const context = await browser.newContext();
await context.route(`${baseURL}/api/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/api/products/22/details") {
    return route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ message: "We are working hard to provide this product at the best possible price. Please check back soon." }),
    });
  }
  return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
});

const page = await context.newPage();
try {
  await page.goto(`${baseURL}/products/22`);
  await page.getByRole("heading", { name: "We’re working on it" }).waitFor();
  assert.equal(
    await page.getByText("We are working hard to provide this product at the best possible price. Please check back soon.", { exact: true }).count(),
    1,
  );
  assert.equal(await page.getByRole("button", { name: /Add to cart/i }).count(), 0);
  console.log("PASS: inactive product URLs show the public unavailable state.");
} finally {
  await context.close();
  await browser.close();
}
