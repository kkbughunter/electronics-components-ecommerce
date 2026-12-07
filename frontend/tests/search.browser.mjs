// Fixtures verify the search UI/API contract. ProductSearchTests verifies actual database matching.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const context = await browser.newContext();
const calls = [];
const product = {
  productId: 1, name: "Arduino Uno", description: "Development board",
  price: 450, maxPrice: 450, categoryId: 1, categoryName: "Boards",
  stockQuantity: 10, isActive: true, averageRating: 0, reviewCount: 0, purchaserCount: 0,
};

await context.route("**/*", async (route) => {
  const request = route.request();
  const url = new URL(request.url());
  if (!["xhr", "fetch"].includes(request.resourceType()) || /\/(src|@)/.test(url.pathname)) {
    return route.continue();
  }
  const path = url.pathname.replace(/^\/api/, "");
  let data = [];
  if (/\/products(?:\/category\/\d+)?\/active$/.test(path)) {
    const q = url.searchParams.get("q");
    calls.push({ path, q });
    const content = q === "no-such-component" ? [] : [product];
    data = { content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, first: true, last: true };
  } else if (path === "/categories") {
    data = [{ categoryId: 1, categoryName: "Boards", parentCategoryId: null }];
  } else if (path === "/innovation/links") {
    data = {};
  }
  return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data }) });
});

try {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
  await page.goto(`${base}/search?q=Arduino`);
  await page.locator(".store-result-count", { hasText: "1 products" }).waitFor();
  for (const query of ["rdui", "ard uino", "arduino-uno", "arduno"]) {
    const response = page.waitForResponse((r) => {
      const url = new URL(r.url());
      return url.pathname.endsWith("/products/active") && url.searchParams.get("q") === query;
    });
    await page.getByRole("searchbox", { name: "Search components" }).fill(query);
    await page.getByRole("button", { name: "Submit search" }).click();
    await response;
    await page.locator(".store-result-count", { hasText: "1 products" }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("q"), query);
    assert.equal(await page.locator("#products .store-card-title").innerText(), "Arduino Uno");
    assert.equal(await page.getByText("Best matches first", { exact: true }).count(), 1);
  }
  await page.goto(`${base}/search?category=1&q=ard%20uino`);
  await page.locator(".store-result-count", { hasText: "1 products" }).waitFor();
  assert.ok(calls.some((c) => c.path === "/products/category/1/active" && c.q === "ard uino"));
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.goto(`${base}/search?q=no-such-component`);
  await page.getByRole("heading", { name: "No components found" }).waitFor();
  assert.ok(await page.getByText("Try a shorter part name, fewer keywords, or clear the category filter.", { exact: true }).isVisible());
  assert.deepEqual(errors, []);
  console.log("PASS: search submissions, results, category URL, mobile layout and no-results guidance");
} finally {
  await browser.close();
}
