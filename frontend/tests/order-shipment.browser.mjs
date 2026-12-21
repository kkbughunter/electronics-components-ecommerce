// Courier and AWB number on orders, with mocked APIs (no real orders change).
// Admin: shipping an online order asks for the courier (customer's checkout choice first) and AWB number, shows the
// courier's tracking link as soon as a courier is picked, rejects malformed AWB numbers, and sends the cleaned AWB.
// The order page, the admin order list (also searchable by AWB) and the customer's order page then show the courier,
// the AWB number and a "Track on <courier>" link. Phone widths must not overflow sideways.
// Usage: STOREFRONT_URL=http://127.0.0.1:5173 node tests/order-shipment.browser.mjs
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const out = join(tmpdir(), "villpo-order-shipment");
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const errors = [];
const updates = [];
const created = "2026-12-20T10:30:00";
let order = {
  orderId: 1, orderNumber: "ORD-00000001", userId: 7, userEmail: "maker@example.com", customerFirstName: "Maker", customerLastName: "One",
  status: "PACKED", paymentStatus: "PAID", source: "ONLINE", shippingMethod: "ONLINE_COURIER",
  subtotalAmount: 400, shippingFee: 85, taxAmount: 72, discountAmount: 0, totalAmount: 557, currency: "INR", createdDt: created,
  items: [], tracking: [{ trackingEventId: 1, status: "PLACED", note: "Payment completed; order placed", eventTime: created }],
  courier: null, courierName: null, awbNumber: null, trackingUrl: null,
};
const trackingUrls = { DELHIVERY: "https://www.delhivery.com/tracking", XPRESSBEES: "https://www.xpressbees.com/shipment/tracking" };
const courierNames = { DELHIVERY: "Delhivery", XPRESSBEES: "XpressBees" };
const summary = () => ({ orderId: order.orderId, orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus, totalAmount: order.totalAmount, currency: "INR", createdDt: created, source: "ONLINE", customerFirstName: "Maker", customerLastName: "One", customerEmail: order.userEmail, courierName: order.courierName, awbNumber: order.awbNumber });
const page0 = (content) => ({ content, page: 0, number: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true });

async function openPage(role, viewport = { width: 1366, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const payload = Buffer.from(JSON.stringify({ sub: role === "USER" ? "7" : "1", type: "access", roles: [role], exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  await context.addInitScript((token) => { localStorage.setItem("accessToken", token); localStorage.setItem("rememberMe", "true"); }, `x.${payload}.x`);
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname.replace(/^\/api/, "");
    let data = [];
    if (path === "/admin/orders/1/status" && request.method() === "PATCH") {
      const body = request.postDataJSON();
      updates.push(body);
      const changed = body.courier && (body.courier !== order.courier || body.awbNumber !== order.awbNumber);
      order = { ...order, status: body.status, expectedDeliveryDate: body.expectedDeliveryDate || order.expectedDeliveryDate,
        ...(changed ? { courier: body.courier, courierName: courierNames[body.courier], awbNumber: body.awbNumber, trackingUrl: trackingUrls[body.courier] } : {}),
        tracking: [...order.tracking, { trackingEventId: order.tracking.length + 1, status: body.status, note: changed ? `Shipped via ${courierNames[body.courier]}, AWB ${body.awbNumber}` : `Status updated to ${body.status}`, eventTime: "2026-12-21T09:00:00" }] };
      data = order;
    } else if (path === "/orders/1" || path === "/orders/admin/1") data = order;
    else if (path === "/orders/1/tracking") data = order.tracking;
    else if (path === "/orders") data = [summary()];
    else if (path === "/admin/orders" || path === "/orders/admin") data = page0([summary(), { ...summary(), orderId: 2, orderNumber: "ORD-00000002", courierName: null, awbNumber: null }]);
    else if (path.startsWith("/payments/orders/")) data = { attempts: [] };
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

try {
  // Admin ships the order.
  const admin = await openPage("ADMIN");
  await admin.goto(`${base}/admin/orders/1`);
  await admin.getByRole("heading", { name: "Update order" }).waitFor();
  const shipment = admin.locator("fieldset", { hasText: "Courier and AWB" });
  await shipment.getByText("(optional)").waitFor(); // Packed: may be filled in early.
  await admin.getByLabel("Order status").selectOption("SHIPPED");
  await shipment.getByText("(required to ship)").waitFor();
  await shipment.getByText("Customer chose Delhivery or XpressBees at checkout.").waitFor();
  const courierSelect = shipment.locator("select");
  const courierOptions = await courierSelect.locator("option").allTextContents();
  assert.deepEqual(courierOptions, ["Select courier", "Delhivery", "XpressBees", "ST Courier", "Professional Courier"]);
  await admin.getByLabel("Expected delivery").fill("2026-12-28");

  // Saving without courier details is blocked by the browser.
  await admin.getByRole("button", { name: "Save order update" }).click();
  assert.equal(updates.length, 0, "Shipping an online order needs a courier and AWB number");

  await courierSelect.selectOption("DELHIVERY");
  const link = shipment.getByRole("link", { name: "https://www.delhivery.com/tracking" });
  assert.equal(await link.getAttribute("href"), "https://www.delhivery.com/tracking");
  assert.equal(await link.getAttribute("target"), "_blank");
  await courierSelect.selectOption("XPRESSBEES");
  await shipment.getByRole("link", { name: "https://www.xpressbees.com/shipment/tracking" }).waitFor();
  await courierSelect.selectOption("DELHIVERY");

  await admin.getByLabel("AWB number").fill("12#4");
  await admin.getByRole("button", { name: "Save order update" }).click();
  await admin.getByText("AWB number must be 4 to 40 letters, digits or hyphens.").waitFor();
  assert.equal(updates.length, 0);

  await admin.getByLabel("AWB number").fill(" 1234 5678 9012 ");
  await admin.locator("form", { hasText: "Update order" }).screenshot({ path: join(out, "admin-update-form.png") });
  await admin.getByRole("button", { name: "Save order update" }).click();
  await admin.getByText("Order updated successfully.").waitFor();
  assert.deepEqual(updates.at(-1), { status: "SHIPPED", expectedDeliveryDate: "2026-12-28", location: null, note: null, courier: "DELHIVERY", awbNumber: "123456789012" });
  const adminCard = admin.getByRole("region", { name: "Shipment tracking" });
  await adminCard.getByText("123456789012", { exact: true }).waitFor();
  assert.equal(await adminCard.getByRole("link", { name: /Track on Delhivery/ }).getAttribute("href"), "https://www.delhivery.com/tracking");
  await admin.getByText("Shipped via Delhivery, AWB 123456789012").waitFor();
  assert.equal(await admin.getByLabel("AWB number").inputValue(), "123456789012", "The form shows the saved AWB number");
  await admin.screenshot({ path: join(out, "admin-order.png"), fullPage: true });

  // A later status change keeps the courier details without logging them again.
  await admin.getByLabel("Order status").selectOption("OUT_FOR_DELIVERY");
  await admin.getByRole("button", { name: "Save order update" }).click();
  await admin.getByText("Status updated to OUT_FOR_DELIVERY").waitFor();
  assert.equal(updates.at(-1).courier, "DELHIVERY");
  assert.equal(updates.at(-1).awbNumber, "123456789012");

  // Admin order list: courier and AWB under the order number, searchable by AWB.
  await admin.goto(`${base}/admin/orders`);
  await admin.getByText("Delhivery · AWB").waitFor();
  await admin.getByPlaceholder("Search order id, customer, email, AWB...").first().fill("1234567890");
  await admin.getByText("ORD-00000001", { exact: true }).waitFor();
  assert.equal(await admin.getByText("ORD-00000002", { exact: true }).count(), 0, "AWB search keeps only the matching order");

  // Customer sees the shipment on their order.
  const customer = await openPage("USER");
  await customer.goto(`${base}/client/orders`);
  await customer.getByRole("button", { name: "View" }).first().click();
  const card = customer.getByRole("region", { name: "Shipment tracking" });
  await card.getByText("Shipped with Delhivery").waitFor();
  await card.getByText("123456789012", { exact: true }).waitFor();
  const track = card.getByRole("link", { name: /Track on Delhivery/ });
  assert.equal(await track.getAttribute("href"), "https://www.delhivery.com/tracking");
  assert.equal(await track.getAttribute("rel"), "noopener noreferrer");
  await card.screenshot({ path: join(out, "customer-shipment.png") });

  for (const [role, path] of [["USER", "/client/orders"], ["ADMIN", "/admin/orders/1"]]) {
    const phone = await openPage(role, { width: 390, height: 844 });
    await phone.goto(`${base}${path}`);
    if (role === "USER") await phone.getByRole("button", { name: "View" }).first().click();
    await phone.getByRole("region", { name: "Shipment tracking" }).waitFor();
    assert.ok(await noOverflow(phone), `Sideways overflow at phone width: ${path}`);
    await phone.screenshot({ path: join(out, `phone-${role.toLowerCase()}.png`), fullPage: true });
  }

  assert.deepEqual(errors, []);
  console.log(`Order shipment browser checks passed. Screenshots: ${out}`);
} finally {
  await browser.close();
}
