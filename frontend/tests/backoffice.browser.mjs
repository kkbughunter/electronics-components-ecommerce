// Mocked API browser checks: never writes to a real database or sends mail.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const output = join(tmpdir(), "villpo-backoffice-qa"); await mkdir(output, { recursive: true });
const errors = [];
const product = { productId: 1, name: "ESP32 38 Pin", price: 450, gstPercentage: 18, stockQuantity: 10, minimumCost: 330, hsnCode: "8542", baseUnit: "PCS" };
const buyer = { id: 1, firstName: "Maker", lastName: "School", businessName: "Maker School", customerType: "SCHOOL", phone: "9999999999", address: "Chennai", stateCode: "33", active: true };
let vendor = { id: 1, name: "Board supplier", active: true };
let mappings = [];
let po = null;
let receipts = [];
let sales = [];
let requests = [];
const stateNames = { "33": "Tamil Nadu", "29": "Karnataka" };
let deliveryCharges = { defaultCharge: 85, maxOrderWeightKg: 3, stateCharges: [{ stateCode: "33", stateName: "Tamil Nadu", amount: 65 }] };
const paginate = content => ({ content, number: 0, totalPages: 1, totalElements: content.length, first: true, last: true });
async function pageFor(role) {
  const context = await browser.newContext();
  const token = Buffer.from(JSON.stringify({ sub: "1", roles: [role], exp: Math.floor(Date.now()/1000) + 3600 })).toString("base64url");
  await context.addInitScript(token => { localStorage.setItem("accessToken", token); localStorage.setItem("rememberMe", "true"); }, `test.${token}.test`);
  await context.route("**/api/**", async route => {
    const req = route.request(); const path = new URL(req.url()).pathname.replace(/^\/api/, ""); const method = req.method();
    if (!["xhr", "fetch"].includes(req.resourceType())) return route.continue();
    const body = method === "GET" ? null : req.postDataJSON(); requests.push({ method, path, body });
    let data;
    if (path === "/backoffice/states") data = stateNames;
    else if (path === "/admin/delivery-charges") {
      if (body) deliveryCharges = { ...body, stateCharges: body.stateCharges.map(s => ({ ...s, stateName: stateNames[s.stateCode] })) };
      data = deliveryCharges;
    }
    else if (path.startsWith("/backoffice/products")) data = [product];
    else if (path === "/backoffice/customers") data = method === "GET" ? [buyer] : { ...body, id: 2 };
    else if (path === "/admin/vendors") { if (body) vendor = { ...body, id: 1 }; data = method === "GET" ? [vendor] : vendor; }
    else if (path === "/admin/vendors/1/products") { if (body) mappings = [{ ...body, id: 1 }]; data = method === "GET" ? mappings : mappings[0]; }
    else if (path === "/admin/purchase-orders") {
      if (body) po = { ...body, id: 1, number: "PO-00000001", vendorName: vendor.name, status: "DRAFT", version: 0, total: 1650, items: body.items.map(i => ({ ...i, id: 1, productName: product.name, orderedPieces: i.quantity * i.piecesPerUnit, fulfilledPieces: 0 })) };
      data = method === "GET" ? paginate(po ? [po] : []) : po;
    } else if (path === "/admin/purchase-orders/1") data = po;
    else if (path.endsWith("/submit")) { po = { ...po, status: "ORDERED", version: 1 }; data = po; }
    else if (path.endsWith("/receipts")) {
      if (body) { assert.equal(body.items[0].quantity, 2); assert.equal(body.items[0].fulfilledOrderedPieces, 2); assert.ok(body.requestKey); receipts = [{ ...body, id: 1, createdAt: new Date().toISOString(), items: body.items.map(i => ({ ...i, id: 1, receivedPieces: i.quantity * i.piecesPerUnit, productName: product.name })) }]; po = { ...po, version: 2, status: "PARTIALLY_RECEIVED", items: po.items.map(i => ({ ...i, fulfilledPieces: 2 })) }; }
      data = method === "GET" ? receipts : receipts[0];
    } else if (path === "/backoffice/orders/preview") {
      if (body.items[0].unitPrice <= 330) return route.fulfill({ status: 400, json: { message: "Effective selling price must be strictly above purchase cost" } });
      data = { subtotal: 800, discount: 0, taxable: 800, cgst: 72, sgst: 72, utgst: 0, igst: 0, tax: 144, total: 944, jurisdiction: "CGST_SGST" };
    } else if (path === "/backoffice/orders") { sales.push(body); data = { orderId: 1, orderNumber: "ORD-00000001", totalAmount: 944, paymentStatus: "PENDING" }; }
    else if (path === "/orders/1/invoice.pdf") return route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4\nmock bill" });
    else if (path === "/admin/company-detail") data = body || { businessName: "Development store", billingEnabled: false, gstRegistered: true, costPolicy: "HIGHEST", invoicePrefix: "VP" };
    else if (path === "/admin/price-changes") data = paginate([]);
    else if (path === "/admin/orders") data = paginate([{ orderId: 1, orderNumber: "ORD-00000001", invoiceNumber: "VP/2627/000001", status: "PLACED", paymentStatus: "PENDING", totalAmount: 944, currency: "INR", createdDt: new Date().toISOString() }]);
    else if (path === "/orders/1") data = { orderId: 1, orderNumber: "ORD-00000001", invoiceNumber: "VP/2627/000001", customerFirstName: "Maker School", buyerAddress: "Chennai", totalAmount: 944, paymentStatus: "PENDING", items: [], tracking: [] };
    else if (path.startsWith("/payments/orders/1")) data = { attempts: [] };
    else return route.fulfill({ status: 404, json: { message: `Unmocked API ${path}` } });
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage(); page.on("pageerror", e => errors.push(e.message)); return page;
}
try {
  const superPage = await pageFor("SUPER_ADMIN");
  await superPage.goto(`${base}/superadmin/vendors`);
  await superPage.getByRole("button", { name: "Create vendor", exact: true }).click();
  await superPage.getByLabel("Vendor name", { exact: true }).fill("Board supplier");
  await superPage.getByRole("button", { name: "Save vendor" }).click();
  await superPage.getByRole("button", { name: "Products & prices" }).click();
  await superPage.getByLabel("Catalog product").selectOption("1");
  await superPage.getByLabel("Purchase price per unit").fill("330");
  await superPage.getByRole("button", { name: "Save product mapping" }).click();
  await superPage.getByText("₹330.00", { exact: true }).waitFor();
  await superPage.goto(`${base}/superadmin/purchases`);
  await superPage.getByRole("button", { name: "Create purchase order", exact: true }).click();
  await superPage.getByLabel("Vendor", { exact: true }).selectOption("1");
  await superPage.getByLabel("Vendor product", { exact: true }).selectOption("1");
  await superPage.getByRole("button", { name: "Add item", exact: true }).click();
  await superPage.getByLabel("Qty", { exact: true }).fill("5");
  await superPage.getByRole("button", { name: "Save draft" }).click();
  await superPage.getByRole("button", { name: "Submit purchase order" }).click();
  await superPage.getByRole("heading", { name: "Receive delivery" }).waitFor();
  await superPage.getByLabel("Qty", { exact: true }).fill("2");
  await superPage.getByRole("button", { name: "Post receipt & update stock" }).click();
  await superPage.getByText("PARTIALLY RECEIVED", { exact: true }).first().waitFor();
  assert.equal(receipts.length, 1);
  await superPage.screenshot({ path: join(output, "partial-receipt.png"), fullPage: true });
  await superPage.goto(`${base}/superadmin/company`);
  await superPage.getByLabel("Purchase-cost baseline").selectOption("AVERAGE");
  await superPage.getByRole("button", { name: "Save company details" }).click();
  await superPage.getByText("Saved successfully", { exact: true }).waitFor();
  assert.equal(requests.findLast(r => r.path === "/admin/company-detail" && r.method === "PUT").body.costPolicy, "AVERAGE");
  for (const path of ["company", "vendors", "purchases", "business-customers", "sales/new", "price-changes"]) {
    await superPage.goto(`${base}/superadmin/${path}`);
    await superPage.setViewportSize({ width: 390, height: 844 });
    assert.ok(await superPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Mobile overflow: ${path}`);
  }
  await superPage.setViewportSize({ width: 1440, height: 900 });
  await superPage.goto(`${base}/superadmin/invoices`);
  await superPage.getByText("VP/2627/000001", { exact: true }).click();
  await superPage.getByRole("button", { name: "Download bill PDF", exact: true }).waitFor();
  const admin = await pageFor("ADMIN");
  await admin.goto(`${base}/admin/sales/new`);
  assert.equal(await admin.getByRole("button", { name: "Vendors", exact: true }).count(), 0);
  await admin.getByLabel("Customer (required)").selectOption("1");
  await admin.getByLabel("Add product", { exact: true }).selectOption("1");
  await admin.getByRole("button", { name: "Add item", exact: true }).click();
  await admin.getByLabel("Quantity", { exact: true }).fill("2");
  await admin.getByLabel("Agreed unit price").fill("330");
  await admin.getByLabel("Reason for negotiated prices / discount").fill("School price");
  await admin.getByRole("button", { name: "Review prices & totals" }).click();
  await admin.getByRole("alert").filter({ hasText: "above purchase cost" }).waitFor(); assert.equal(sales.length, 0);
  await admin.getByLabel("Agreed unit price").fill("400");
  await admin.getByRole("button", { name: "Review prices & totals" }).click();
  await admin.getByRole("button", { name: "Create order & generate bill" }).click();
  await admin.getByRole("heading", { name: "Order ORD-00000001" }).waitFor(); assert.equal(sales.length, 1); assert.ok(sales[0].requestKey);
  const downloadPromise = admin.waitForEvent("download"); await admin.getByRole("button", { name: "Download bill PDF" }).click(); assert.equal((await downloadPromise).suggestedFilename(), "invoice-1.pdf");
  await admin.getByRole("button", { name: "New sale", exact: true }).click();
  await admin.getByLabel("Add product", { exact: true }).selectOption("1");
  await admin.getByRole("button", { name: "Add item", exact: true }).click();
  await admin.getByLabel("Quantity", { exact: true }).fill("2");
  await admin.getByLabel("Agreed unit price").fill("400");
  await admin.getByLabel("Reason for negotiated prices / discount").fill("School price");
  await admin.getByRole("button", { name: "Review prices & totals" }).click();
  await admin.getByRole("button", { name: "Create order & generate bill" }).click();
  await admin.getByRole("heading", { name: "Order ORD-00000001" }).waitFor();
  assert.notEqual(sales[1].requestKey, sales[0].requestKey, "An intentional new identical sale needs a fresh request key");
  await admin.goto(`${base}/admin/business-customers`);
  await admin.getByRole("button", { name: "Create customer", exact: true }).click();
  await admin.getByLabel("First name", { exact: true }).fill("Reseller");
  await admin.getByLabel("Phone", { exact: true }).fill("9999999998");
  await admin.getByLabel("Billing address", { exact: true }).fill("Chennai");
  await admin.getByLabel("State / Union territory").selectOption("33");
  await admin.getByRole("button", { name: "Save customer", exact: true }).click();
  await admin.getByText("Saved successfully", { exact: true }).waitFor();
  assert.deepEqual(errors, []); console.log(`Backoffice browser checks passed. Screenshots: ${output}`);
} catch (error) { console.error("Browser errors:", errors); for (const c of browser.contexts()) for (const p of c.pages()) { console.error(p.url(), (await p.locator("body").innerText()).slice(-4500)); await p.screenshot({path: join(output, "failure.png"), fullPage:true}); } throw error; } finally { await browser.close(); }
