// Product workspace check: renders every tab at desktop and phone width with mocked APIs and
// exercises the quick stock, tax and vendor actions, asserting the request bodies.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const DIR = join(tmpdir(), "villpo-product-workspace") + "/";
mkdirSync(DIR, { recursive: true });
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const payload = Buffer.from(JSON.stringify({ sub: "1", email: "admin@example.com", roles: ["SUPER_ADMIN"], exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");

const product = { productId: 113, name: "ESP32 Development Board", description: "Wi-Fi + BLE board", price: 450, maxPrice: 520, gstPercentage: 18, stockQuantity: 12,
  widthCm: 5, heightCm: 2, weightKg: 0.05, mainImageUploadId: null, productTag: null, isActive: true, categoryId: 3, categoryName: "Boards", images: [],
  averageRating: 0, reviewCount: 0, purchaserCount: 4 };
const items = [
  { id: 1, vendorId: 7, vendorName: "Robu Supplies", productId: 113, productName: product.name, unit: "BOX", piecesPerUnit: 10, unitPrice: 3000, vendorPrice: 300, sellingPrice: 450, difference: 150, active: true, unitsSold: 42, vendorProductName: "ESP32-WROOM" },
  { id: 2, vendorId: 8, vendorName: "Chennai Electronics", productId: 113, productName: product.name, unit: "PCS", piecesPerUnit: 1, unitPrice: 340, vendorPrice: 340, sellingPrice: 450, difference: 110, active: true, unitsSold: 42, vendorProductName: null },
];
const requests = [];
async function run(width, height, tag) {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(t => { localStorage.setItem("accessToken", t); localStorage.setItem("rememberMe", "true"); }, `test.${payload}.test`);
  await context.route("**/*", async (route) => {
    const request = route.request(); const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname.replace(/^\/api/, ""); const method = request.method();
    if (method !== "GET") requests.push({ method, path, body: request.postDataJSON?.() ?? null });
    let data = [];
    if (path === "/products/113/details") data = product;
    else if (path === "/products/113" && method === "PUT") data = product;
    else if (path === "/admin/products/113/billing") data = method === "GET" ? { productId: 113, hsnCode: null, baseUnit: "PCS", gstPercentage: 18 } : {};
    else if (path === "/admin/products/113/profit-policy") data = { purchaseCost: 320, sellingPrice: 450, feePercentage: 2, costPolicy: "HIGHEST" };
    else if (path === "/admin/vendor-items/113") data = { productName: product.name, items, months: [] };
    else if (path === "/admin/vendors") data = [{ id: 7, name: "Robu Supplies", active: true }, { id: 8, name: "Chennai Electronics", active: true }, { id: 9, name: "Mumbai Parts", active: true }];
    else if (/\/admin\/vendors\/\d+\/products/.test(path)) data = {};
    else if (path === "/admin/products/113/stock-movements") data = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, pieces: i % 3 ? -1 : 10, balance: 12 + i, source: i % 3 ? "ONLINE_SALE" : "PURCHASE_RECEIPT", createdAt: "2026-12-2" + (i % 9) + "T10:00:00", totalCost: 300 }));
    else if (path === "/admin/products/113/vendor-price-history") data = [{ id: 1, vendorId: 7, oldUnitPrice: 2900, newUnitPrice: 3000, changedAt: "2026-12-01T09:00:00" }];
    else if (path === "/admin/products/113/customer-price-history") data = [{ id: 1, oldPrice: 430, newPrice: 450, changedAt: "2026-11-01T09:00:00" }];
    else if (path === "/categories") data = [{ categoryId: 3, categoryName: "Boards", parentCategoryId: null }];
    else if (path.startsWith("/products/category/")) data = { content: [], page: 0, totalElements: 0, totalPages: 0 };
    else if (path === "/innovation/links") data = {};
    else if (path.includes("external-offers")) data = [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data }) });
  });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await page.goto(`${base}/superadmin/products/113/edit`);
  await page.getByRole("heading", { name: "ESP32 Development Board" }).first().waitFor();
  await page.getByText("HSN code missing", { exact: false }).waitFor();
  assert.equal(await overflow(), false, `${tag}: details overflow`);
  await page.screenshot({ path: `${DIR}ws-${tag}-details.png`, fullPage: false });
  for (const name of ["Tax & billing", "Vendors", "Stock & history"]) {
    await page.getByRole("tab", { name }).click();
    await page.waitForTimeout(300);
    assert.equal(await overflow(), false, `${tag}: ${name} overflow`);
    await page.screenshot({ path: `${DIR}ws-${tag}-${name.split(" ")[0].toLowerCase()}.png`, fullPage: true });
  }
  assert.ok(new URL(page.url()).searchParams.get("tab") === "history");
  if (tag === "desktop") {
    // Quick stock: add 5 to 12.
    await page.getByRole("button", { name: "Adjust stock" }).click();
    await page.getByLabel("Pieces").fill("5");
    await page.getByRole("button", { name: "Save stock" }).click();
    await page.getByText("Stock is now 17 PCS.").waitFor();
    // Tax: HSN + 12% GST.
    await page.getByRole("tab", { name: "Tax & billing" }).click();
    await page.getByRole("button", { name: "12%" }).click();
    await page.getByLabel("HSN code").fill("8517");
    await page.getByRole("button", { name: "Save tax details" }).click();
    await page.getByText("Tax details saved.").waitFor();
    // Vendors: switch one off, add a new one.
    await page.getByRole("tab", { name: "Vendors" }).click();
    await page.getByRole("switch", { name: "Chennai Electronics active" }).click();
    await page.getByText("Chennai Electronics switched off").waitFor();
    await page.getByRole("button", { name: "+ Add vendor" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Vendor", { exact: true }).selectOption("9");
    await dialog.getByLabel("Price per purchase unit (₹, excl. GST)").fill("310");
    await dialog.getByText("Cost per piece").waitFor();
    await dialog.getByRole("button", { name: "Save" }).click();
    await page.getByText("Vendor added.").waitFor();
  }
  assert.deepEqual(errors, [], `${tag}: page errors`);
  await browser.close();
}
await run(1366, 900, "desktop");
await run(390, 844, "phone");
const put = requests.filter(r => r.method === "PUT");
const stock = put.find(r => r.path === "/products/113" && r.body.stockQuantity === 17);
assert.ok(stock && stock.body.expectedStockQuantity === 12 && stock.body.price === 450 && stock.body.name === product.name, "stock payload");
assert.ok(put.some(r => r.path === "/admin/products/113/billing" && r.body.hsnCode === "8517" && r.body.baseUnit === "PCS"), "billing payload");
assert.ok(put.some(r => r.path === "/products/113" && r.body.gstPercentage === 12), "gst payload");
assert.ok(put.some(r => r.path === "/admin/vendors/8/products" && r.body.active === false && r.body.unitPrice === 340 && r.body.productId === 113), "toggle payload");
assert.ok(put.some(r => r.path === "/admin/vendors/9/products" && r.body.unitPrice === 310 && r.body.piecesPerUnit === 1 && r.body.unit === "PCS"), "add vendor payload");
console.log(`PASS: workspace tabs at desktop and phone, quick stock, tax and vendor actions. Screenshots in ${DIR}`);
