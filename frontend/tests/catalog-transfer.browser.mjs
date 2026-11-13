// API calls are mocked; never changes real catalog data.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
import { exportProductsCsv, parseProductsCsv } from "../src/features/admin/utils/productCsv.js";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const context = await browser.newContext();
const token = Buffer.from(JSON.stringify({ sub: "1", roles: ["SUPER_ADMIN"], exp: Math.floor(Date.now()/1000)+3600 })).toString("base64url");
await context.addInitScript(value => localStorage.setItem("accessToken", value), `test.${token}.test`);
const product = { name: 'CSV "test", board', description: "Two\nlines", price: 100, maxPrice: 120, gstPercentage: 18,
  stockQuantity: 5, widthCm: 2, heightCm: 3, weightKg: 0.025, categoryId: null, mainImageUploadId: null, productTag: null, isActive: false };
const rows = [{ productId: 42, expectedStockQuantity: 5, product }];
let submitted;
let failImport = false;
await context.route("**/api/**", async route => {
  if (!["xhr", "fetch"].includes(route.request().resourceType())) return route.continue();
  const path = new URL(route.request().url()).pathname;
  let data = [];
  if (path.endsWith("/products/export")) data = rows;
  else if (path.endsWith("/products/import")) {
    submitted = route.request().postDataJSON();
    if (failImport) return route.fulfill({ status: 400, json: { message: "CSV row 2: Category not found. No products were imported." } });
    data = { created: 0, updated: 1 };
  } else if (path.endsWith("/products")) data = { content: [{ productId: 42, ...product }], page: 0, totalPages: 1, totalElements: 1, first: true, last: true };
  else if (path.endsWith("/admin/main-banners")) data = [
    { mainBannerId: 1, headline: "Expiring banner", endDt: new Date(Date.now()+2.5*86400000).toISOString(), isActive: true },
    { mainBannerId: 2, headline: "Evergreen banner", endDt: null, isActive: true },
  ];
  else if (path.endsWith("/admin/home-sliders")) data = [{ homeSliderId: 1, title: "Expired slider", endDt: "2020-01-01T00:00:00Z", isActive: false }];
  return route.fulfill({ json: { data } });
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
try {
  await page.goto(base+"/superadmin/products");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export products", exact: true }).click();
  const download = await downloadPromise;
  assert.deepEqual(parseProductsCsv(await readFile(await download.path(), "utf8")), rows);
  await page.getByRole("button", { name: "Import products", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import products" });
  await dialog.locator('input[type="file"]').setInputFiles({ name: "products.csv", mimeType: "text/csv", buffer: Buffer.from(exportProductsCsv(rows)) });
  await dialog.getByText("Ready to import: 0 new, 1 updates.").waitFor();
  assert.equal(submitted, undefined, "Selecting a file only previews it");
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));
  }
  await dialog.getByRole("button", { name: "Import 1 products", exact: true }).click();
  await dialog.getByRole("status").waitFor();
  assert.deepEqual(submitted, { rows });
  failImport = true;
  await dialog.locator('input[type="file"]').setInputFiles({ name: "products.csv", mimeType: "text/csv", buffer: Buffer.from(exportProductsCsv(rows)) });
  await dialog.getByRole("button", { name: "Import 1 products", exact: true }).click();
  await dialog.getByRole("alert").filter({ hasText: "CSV row 2" }).waitFor();
  await page.goto(base+"/superadmin/main-banners");
  await page.getByText("3 days left", { exact: true }).waitFor();
  await page.getByText("No end date", { exact: true }).waitFor();
  await page.getByRole("button", { name: "+ New Main Banner", exact: true }).click();
  await page.getByText(/Recommended: 1600.*600 px/).waitFor();
  await page.goto(base+"/superadmin/sliders");
  await page.getByText("Ended", { exact: true }).waitFor();
  await page.getByRole("button", { name: "+ New Slider", exact: true }).click();
  await page.getByText(/Recommended: 1600.*500 px/).waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS: CSV download/reimport, preview before save, successful import and server errors, responsive import panel, banner/slider expiry labels and image recommendations.");
} finally { await browser.close(); }
