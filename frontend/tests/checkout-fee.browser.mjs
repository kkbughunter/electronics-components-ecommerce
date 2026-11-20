import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : "playwright");
const baseURL = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const context = await browser.newContext();
const payload = Buffer.from(JSON.stringify({
  sub: "1", type: "access", roles: ["USER"], exp: Math.floor(Date.now() / 1000) + 3600,
})).toString("base64url");
await context.addInitScript((token) => {
  localStorage.setItem("rememberMe", "true");
  localStorage.setItem("accessToken", token);
}, `test.${payload}.test`);

await context.route(`${baseURL}/api/**`, async (route) => {
  const request = route.request();
  const path = new URL(request.url()).pathname.replace(/^\/api/, "");
  let data = [];
  if (path === "/cart") data = {
    totalItems: 2, subtotalAmount: 698, shippingFee: 50, taxAmount: 125.64,
    totalAmount: 873.64, items: [{
      productId: 1, productName: "ESP32 board", quantity: 2, unitPrice: 349,
      availableStock: 20, available: true,
    }],
  };
  if (path === "/payments/gateways") data = [
    { gateway: "RAZORPAY", feePercentage: 2 },
    { gateway: "CASHFREE", feePercentage: 1.95 },
  ];
  if (path === "/cart/checkout/quote") {
    const body = request.postDataJSON();
    const cashfree = body.gateway === "CASHFREE";
    data = {
      gateway: body.gateway, totalItems: 2, subtotalAmount: 698, shippingFee: 50,
      taxAmount: 125.64, baseTotalAmount: 873.64,
      paymentFeePercentage: cashfree ? 1.95 : 2,
      paymentFeeAmount: cashfree ? 17.04 : 17.47,
      totalAmount: cashfree ? 890.68 : 891.11, currency: "INR",
    };
  }
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
});

const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
try {
  await page.goto(`${baseURL}/client/cart`);
  await page.waitForTimeout(500);
  const diagnosticBody = await page.locator("body").innerText();
  if (!diagnosticBody.includes("Your cart summary")) throw new Error(`Unexpected page: ${diagnosticBody}; errors: ${pageErrors.join(" | ")}`);
  await page.getByText("Razorpay (2%)", { exact: true }).waitFor();
  assert.equal(await page.getByText("₹17.47", { exact: true }).count(), 1);
  assert.equal(await page.getByText("₹891.11", { exact: true }).count(), 1);

  await page.getByLabel("Cashfree").check();
  await page.getByText("Cashfree (1.95%)", { exact: true }).waitFor();
  assert.equal(await page.getByText("₹17.04", { exact: true }).count(), 1);
  assert.equal(await page.getByText("₹890.68", { exact: true }).count(), 1);
  assert.equal(await page.getByRole("button", { name: "Checkout Selected (1)" }).isEnabled(), true);

  await page.getByRole("button", { name: "Unselect All" }).click();
  assert.equal(await page.getByRole("button", { name: "Checkout Selected (0)" }).isDisabled(), true);
  console.log("PASS: checkout displays and guards backend-quoted gateway fees.");
} finally {
  await context.close();
  await browser.close();
}
