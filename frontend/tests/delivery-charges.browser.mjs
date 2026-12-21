// Delivery charge settings with mocked APIs (no real settings change).
// The super admin sets one standard charge plus optional per-state charges (Tamil Nadu 65, others 85 by default)
// and a maximum order weight at /superadmin/company#delivery-charges. Checks the "Customers pay" summary,
// adding/removing state charges, the saved request, server errors, the Setup menu link and phone width.
// Usage: STOREFRONT_URL=http://127.0.0.1:5173 node tests/delivery-charges.browser.mjs
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const out = join(tmpdir(), "villpo-delivery-charges");
await mkdir(out, { recursive: true });

const states = { "33": "Tamil Nadu", "29": "Karnataka", "32": "Kerala", "34": "Puducherry" };
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const errors = [];
const saved = [];
let charges = { defaultCharge: 85, maxOrderWeightKg: 3, stateCharges: [{ stateCode: "33", stateName: "Tamil Nadu", amount: 65 }] };

async function openPage(viewport) {
  const context = await browser.newContext({ viewport });
  const payload = Buffer.from(JSON.stringify({ sub: "1", type: "access", roles: ["SUPER_ADMIN"], exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  await context.addInitScript((token) => { localStorage.setItem("accessToken", token); localStorage.setItem("rememberMe", "true"); }, `x.${payload}.x`);
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname.replace(/^\/api/, "");
    let data = [];
    if (path === "/admin/delivery-charges") {
      if (request.method() === "PUT") {
        const body = request.postDataJSON();
        saved.push(body);
        if (body.defaultCharge === 1) return route.fulfill({ status: 400, json: { message: "Delivery settings could not be saved" } });
        charges = { ...body, stateCharges: body.stateCharges.map((s) => ({ ...s, stateName: states[s.stateCode] })).sort((a, b) => a.stateName.localeCompare(b.stateName)) };
      }
      data = charges;
    } else if (path === "/backoffice/states") data = states;
    else if (path === "/admin/company-detail") data = { businessName: "Villpo Store", billingEnabled: false, gstRegistered: true, costPolicy: "HIGHEST", invoicePrefix: "VP", stateCode: "33" };
    else if (path === "/backoffice/products") data = [];
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}
const chip = (page, text) => page.getByText(text, { exact: true });

try {
  const page = await openPage({ width: 1366, height: 900 });
  await page.goto(`${base}/superadmin/company#delivery-charges`);
  await chip(page, "Tamil Nadu: ₹65.00").waitFor();
  await chip(page, "All other states: ₹85.00").waitFor();
  assert.equal(await page.getByLabel("Standard delivery charge (₹)").inputValue(), "85");
  assert.equal(await page.getByLabel("Maximum order weight (kg)").inputValue(), "3");
  assert.equal(await page.getByLabel("Tamil Nadu charge (₹)").inputValue(), "65");

  // Add Karnataka at 75 and raise the standard charge; the summary follows the draft.
  await page.getByRole("button", { name: "Add state charge" }).click();
  const newState = page.getByLabel("State", { exact: true }).last();
  assert.equal(await newState.locator("option", { hasText: "Tamil Nadu" }).count(), 0, "A state that already has a charge is not offered again");
  await newState.selectOption("29");
  await page.getByLabel("Karnataka charge (₹)").fill("75");
  await page.getByLabel("Standard delivery charge (₹)").fill("90");
  await chip(page, "Karnataka: ₹75.00").waitFor();
  await chip(page, "All other states: ₹90.00").waitFor();
  await page.getByRole("button", { name: "Save delivery charges" }).click();
  await chip(page, "Delivery charges saved").waitFor();
  assert.deepEqual(saved.at(-1), { defaultCharge: 90, maxOrderWeightKg: 3, stateCharges: [{ stateCode: "33", amount: 65 }, { stateCode: "29", amount: 75 }] });
  await page.locator("#delivery-charges").screenshot({ path: join(out, "delivery-charges-desktop.png") });

  // A new row cannot be saved without choosing its state.
  const count = saved.length;
  await page.getByRole("button", { name: "Add state charge" }).click();
  await page.getByRole("button", { name: "Save delivery charges" }).click();
  assert.equal(saved.length, count, "The browser blocks a state charge without a state");
  await page.getByRole("button", { name: "Remove" }).last().click();

  // Removing every state charge means everyone pays the standard charge.
  while (await page.getByRole("button", { name: "Remove" }).count()) await page.getByRole("button", { name: "Remove" }).first().click();
  await chip(page, "Every state: ₹90.00").waitFor();
  await page.getByText("No state has its own charge: every order pays the standard charge.").waitFor();
  await page.getByRole("button", { name: "Save delivery charges" }).click();
  await chip(page, "Delivery charges saved").waitFor();
  assert.deepEqual(saved.at(-1).stateCharges, []);

  // Server validation messages are shown.
  await page.getByLabel("Standard delivery charge (₹)").fill("1");
  await page.getByRole("button", { name: "Save delivery charges" }).click();
  await page.getByRole("alert").filter({ hasText: "Delivery settings could not be saved" }).waitFor();

  // The Setup menu links straight to the panel.
  await page.goto(`${base}/superadmin/vendors`);
  await page.getByRole("button", { name: "Setup" }).first().click();
  await page.getByRole("button", { name: "Delivery charges" }).click();
  await page.waitForURL(/\/superadmin\/company#delivery-charges$/);
  await page.locator("#delivery-charges").getByRole("heading", { name: "Delivery charges" }).waitFor();

  // Phone width: state rows stack without sideways overflow.
  charges = { defaultCharge: 85, maxOrderWeightKg: 3, stateCharges: [{ stateCode: "29", stateName: "Karnataka", amount: 75 }, { stateCode: "33", stateName: "Tamil Nadu", amount: 65 }] };
  const phone = await openPage({ width: 390, height: 844 });
  await phone.goto(`${base}/superadmin/company#delivery-charges`);
  await chip(phone, "Tamil Nadu: ₹65.00").waitFor();
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Delivery settings overflow sideways on a phone");
  await phone.locator("#delivery-charges").screenshot({ path: join(out, "delivery-charges-phone.png") });

  assert.deepEqual(errors, []);
  console.log(`Delivery charge browser checks passed. Screenshots: ${out}`);
} finally {
  await browser.close();
}
