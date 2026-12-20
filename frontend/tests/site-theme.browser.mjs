// Seasonal site theme checks with mocked APIs (no real settings change).
// Christmas: falling snow that never takes clicks, snow caps on cards and buttons, Santa with a gift in the
// bottom-right corner (above the phone tab bar, no close button), snow on the logo, search bar and main banner
// image, no sideways overflow on phones,
// back to the default look when the theme is off, expired or the request fails, and the super-admin switch.
// Themes dress the customer store only: the admin / super-admin console must never show them.
// Usage: STOREFRONT_URL=http://127.0.0.1:5173 node tests/site-theme.browser.mjs
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
const out = join(tmpdir(), "villpo-site-theme");
await mkdir(out, { recursive: true });

const imageUrl = (id) => `https://fixture.test/component-${id}.svg`;
const categories = ["Development boards", "Sensors & modules", "Power & batteries", "Robotics"]
  .map((categoryName, i) => ({ categoryId: i + 1, categoryName, categoryImageUrl: imageUrl(i) }));
const products = ["ESP32 Development Board WiFi + Bluetooth", "Arduino Uno R3 ATmega328P", "HC-SR04 Ultrasonic Sensor", "Raspberry Pi 5 8GB", "SG90 Micro Servo Motor 9g", "DHT22 Temperature Sensor"]
  .map((name, i) => ({
    productId: i + 1, name, description: "A component for your next project.", price: [349, 549, 69, 7999, 119, 179][i], maxPrice: [449, 699, 99, 8499, 159, 249][i],
    stockQuantity: 24, categoryId: (i % 4) + 1, categoryName: categories[i % 4].categoryName, thumbnailUrl: imageUrl(i), mediumImageUrl: imageUrl(i), largeImageUrl: imageUrl(i), gstPercentage: 18,
    images: [{ uploadId: `image-${i}`, processingStatus: "READY", largeUrl: imageUrl(i), mediumUrl: imageUrl(i), thumbnailUrl: imageUrl(i) }],
  }));
const page0 = (content) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true });

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });

/** A context whose /api/site-theme answers `theme` (a { theme, endsOn } object, or a status code to fail). */
async function openContext({ theme, viewport = { width: 1366, height: 900 }, role = null, reducedMotion = "no-preference", adminSettings = null, banners = null }) {
  const context = await browser.newContext({ viewport, reducedMotion, isMobile: viewport.width < 800, hasTouch: viewport.width < 800 });
  if (role) {
    const payload = Buffer.from(JSON.stringify({ sub: "1", type: "access", roles: [role], exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
    await context.addInitScript((token) => { localStorage.setItem("accessToken", token); localStorage.setItem("rememberMe", "true"); }, `x.${payload}.x`);
  }
  const state = { theme, adminSettings, saved: [] };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === "fixture.test" && url.pathname.includes("banner")) {
      return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="480"><defs><linearGradient id="g" x2="1"><stop offset="0" stop-color="#7a1324"/><stop offset="1" stop-color="#1c3f6e"/></linearGradient></defs><rect width="1600" height="480" fill="url(#g)"/><text x="120" y="260" fill="#fff" font-family="Arial" font-size="72" font-weight="700">Christmas sale</text></svg>' });
    }
    if (url.hostname === "fixture.test") {
      return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#fff"/><rect x="50" y="50" width="140" height="140" rx="10" fill="#296c46"/></svg>' });
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname.replace(/^\/api/, "");
    let data = [];
    if (path === "/site-theme") {
      if (typeof state.theme === "number") return route.fulfill({ status: state.theme, json: { message: "Unavailable" } });
      data = state.theme;
    } else if (path === "/admin/site-theme") {
      if (request.method() === "PUT") {
        const body = request.postDataJSON();
        state.saved.push(body);
        state.adminSettings = { theme: body.theme, endsOn: body.endsOn, activeTheme: body.theme, expired: false };
        state.theme = { theme: body.theme, endsOn: body.endsOn };
      }
      data = state.adminSettings;
    } else if (/\/products\/(category\/\d+\/)?active$/.test(path)) data = page0(products);
    else if (/\/products\/\d+\/details$/.test(path)) data = products.find((p) => p.productId === Number(path.match(/products\/(\d+)/)[1]));
    else if (path.endsWith("/categories/active/products")) data = page0(categories.map((c) => ({ ...c, products: products.filter((p) => p.categoryId === c.categoryId) })));
    else if (path.endsWith("/categories")) data = categories;
    else if (path.includes("/main-banners")) data = banners || null;
    else if (path === "/admin/payment-gateways") data = [{ gateway: "RAZORPAY", enabled: true, configured: true, available: true, feePercentage: 2, feeGstPercentage: 18 }];
    return route.fulfill({ json: { data } });
  });
  return { context, state };
}

const capOf = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const after = getComputedStyle(el, "::after");
  return { content: after.content, image: after.backgroundImage.slice(0, 30), position: getComputedStyle(el).position };
});
/** Santa's box once his slide-in has finished, plus what a click on his body would hit. */
const santaState = (page) => page.evaluate(async () => {
  const santa = document.querySelector(".christmas-santa");
  if (!santa) return null;
  await Promise.all(santa.getAnimations().map((animation) => animation.finished));
  const box = santa.getBoundingClientRect();
  const nav = document.querySelector(".store-mobile-nav");
  const navBox = nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect() : null;
  const hit = document.elementFromPoint(box.left + box.width * 0.4, box.top + box.height * 0.6);
  return {
    right: window.innerWidth - box.right, bottom: window.innerHeight - box.bottom, width: box.width,
    navTop: navBox ? window.innerHeight - navBox.top : null,
    clickThrough: !hit?.closest(".christmas-santa"),
  };
});
const themeState = (page) => page.evaluate(() => {
  const canvas = document.querySelector(".site-theme-snowfall");
  const style = canvas && getComputedStyle(canvas);
  return {
    attribute: document.documentElement.dataset.siteTheme || null,
    canvas: Boolean(canvas),
    canvasVisible: Boolean(canvas && style.display !== "none" && canvas.width > 0),
    pointerEvents: style?.pointerEvents || null,
    santa: Boolean(document.querySelector(".christmas-santa")),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  };
});

const errors = [];
const watch = (page) => page.on("pageerror", (error) => errors.push(error.message));
const christmas = { theme: "christmas", endsOn: "2099-12-26" };

try {
  // 1. Christmas on the storefront, desktop.
  {
    const { context } = await openContext({ theme: christmas });
    const page = await context.newPage();
    watch(page);
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".site-theme-snowfall"));
    await page.waitForTimeout(600);
    const state = await themeState(page);
    assert.equal(state.attribute, "christmas");
    assert.ok(state.canvasVisible, "snow canvas is drawn");
    assert.equal(state.pointerEvents, "none", "snow never takes clicks");
    const card = await capOf(page, ".store-product-card");
    assert.equal(card.content, '""', "product cards carry a snow cap");
    assert.match(card.image, /url\(/);
    const button = await capOf(page, ".store-add-button");
    assert.equal(button.content, '""', "buttons carry a snow cap");
    assert.equal((await capOf(page, ".store-logo-mark")).content, '""', "the logo carries a snow cap");
    assert.equal((await capOf(page, ".store-search")).content, '""', "the search bar carries a snow cap");
    // The button under the snow still receives the click target.
    const hit = await page.locator(".store-add-button").first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      el.scrollIntoView({ block: "center" });
      const box = el.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(4, r.height / 4))?.closest(".store-add-button") === el;
    });
    assert.ok(hit, "clicks at the snowy top edge reach the button");
    const santa = await santaState(page);
    assert.ok(santa, "Santa is shown");
    assert.ok(santa.right >= 8 && santa.right <= 16 && Math.abs(santa.bottom) <= 1, `Santa sits in the bottom-right corner: ${JSON.stringify(santa)}`);
    assert.ok(santa.clickThrough, "clicks pass through Santa to the page");
    assert.equal(await page.locator(".christmas-santa button").count(), 0, "Santa has no close button");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(out, "christmas-home-desktop.png") });
    await page.evaluate(() => window.scrollTo(0, 620));
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, "christmas-home-desktop-cards.png") });
    assert.equal(await page.evaluate(() => localStorage.getItem("siteTheme")), JSON.stringify(christmas), "theme remembered for the next visit");

    await page.goto(`${base}/products/1`);
    await page.locator(".store-purchase-panel, .store-detail-add").first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, "christmas-product-desktop.png") });
    await context.close();
  }

  // 1b. A main banner with an uploaded image: its snow sits on top of the image, not hidden behind it.
  {
    const { context } = await openContext({ theme: christmas, banners: [{ mainBannerId: 1, headline: "Christmas sale", imageUrl: "https://fixture.test/banner.svg", primaryCtaLabel: "Shop gifts" }] });
    const page = await context.newPage();
    watch(page);
    await page.goto(base);
    await page.locator(".store-promotion-image").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".site-theme-snowfall"));
    const banner = await page.locator(".store-promotion").evaluate((el) => {
      const after = getComputedStyle(el, "::after");
      const slide = el.querySelector(".store-promotion-slide.is-active");
      return { content: after.content, capZ: Number(after.zIndex), slideZ: Number(getComputedStyle(slide).zIndex) };
    });
    assert.equal(banner.content, '""', "the main banner carries a snow cap");
    assert.ok(banner.capZ > banner.slideZ, `banner snow sits above the banner image: ${JSON.stringify(banner)}`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, "christmas-banner-desktop.png"), clip: { x: 0, y: 0, width: 1366, height: 520 } });
    await context.close();
  }

  // 2. Christmas on a phone: nothing overflows sideways.
  {
    const { context } = await openContext({ theme: christmas, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    watch(page);
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".site-theme-snowfall"));
    await page.waitForTimeout(500);
    const state = await themeState(page);
    assert.equal(state.overflow, 0, "phone page does not scroll sideways");
    const santa = await santaState(page);
    assert.ok(santa && santa.width < 100, "Santa is smaller on phones");
    assert.ok(santa.navTop && santa.bottom >= santa.navTop - 1, `Santa stands above the tab bar: ${JSON.stringify(santa)}`);
    // On innovation pages a Buy Now bar sits above the tab bar; Santa moves up so he never hides it.
    await page.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { className: "innovation-mobile-purchase" })));
    assert.ok((await santaState(page)).bottom >= 130, "Santa stands above the innovation Buy Now bar");
    await page.evaluate(() => document.querySelector(".innovation-mobile-purchase").remove());
    await page.screenshot({ path: join(out, "christmas-home-phone.png") });
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, "christmas-home-phone-cards.png") });
    await context.close();
  }

  // 3. Default theme, a remembered theme the server has switched off, and a failed request: no decoration.
  for (const [label, theme, cached] of [["off", { theme: "default", endsOn: null }, null], ["switched off since last visit", { theme: "default", endsOn: null }, christmas], ["unknown theme", { theme: "holi", endsOn: null }, null], ["request fails", 503, null], ["expired cache, request fails", 503, { theme: "christmas", endsOn: "2001-01-01" }]]) {
    const { context } = await openContext({ theme });
    if (cached) await context.addInitScript((value) => localStorage.setItem("siteTheme", value), JSON.stringify(cached));
    const page = await context.newPage();
    watch(page);
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForTimeout(700);
    const state = await themeState(page);
    assert.equal(state.attribute, null, `${label}: no theme attribute`);
    assert.equal(state.canvas, false, `${label}: no snow`);
    assert.equal(state.santa, false, `${label}: no Santa`);
    assert.equal((await capOf(page, ".store-product-card")).content, "none", `${label}: no snow caps`);
    await context.close();
  }

  // 4. Reduced motion: caps stay, falling snow does not.
  {
    const { context } = await openContext({ theme: christmas, reducedMotion: "reduce" });
    const page = await context.newPage();
    watch(page);
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".site-theme-snowfall"));
    const state = await themeState(page);
    assert.equal(state.canvasVisible, false, "no falling snow with reduced motion");
    assert.ok(state.santa, "Santa still stands in the corner");
    assert.equal(await page.locator(".christmas-santa-wave").evaluate((el) => getComputedStyle(el).animationName), "none", "Santa keeps still");
    assert.equal((await capOf(page, ".store-product-card")).content, '""');
    await context.close();
  }

  // 5. Super admin switches Christmas on and off from the console; the store shows it, the console never does.
  {
    const { context, state } = await openContext({ theme: { theme: "default", endsOn: null }, role: "SUPER_ADMIN", adminSettings: { theme: "default", endsOn: null, activeTheme: "default", expired: false } });
    const page = await context.newPage();
    watch(page);
    await page.goto(`${base}/superadmin/site-theme`);
    await page.getByText("Customers see the default theme.").waitFor();
    assert.ok(await page.getByRole("button", { name: "Seasonal theme" }).first().isVisible(), "nav entry");
    assert.ok(await page.getByLabel("Switch back to default after").isDisabled(), "no end date for the default theme");
    await page.getByRole("radio", { name: /Christmas/ }).check();
    await page.getByLabel("Switch back to default after").fill("2099-12-26");
    await page.getByRole("button", { name: "Save theme" }).click();
    await page.getByRole("status").filter({ hasText: "Christmas is live on the store until 26 Dec 2099" }).waitFor();
    assert.deepEqual(state.saved.at(-1), { theme: "christmas", endsOn: "2099-12-26" });
    await page.waitForTimeout(700);
    const consoleState = await themeState(page);
    assert.equal(consoleState.attribute, null, "the console keeps its normal look");
    assert.equal(consoleState.canvas, false, "no snow in the console");
    assert.equal(consoleState.santa, false, "no Santa in the console");
    await page.screenshot({ path: join(out, "admin-settings-christmas-saved.png") });

    await page.goto(`${base}/superadmin/payment-gateways`);
    await page.getByText("Customer fee").first().waitFor();
    await page.waitForTimeout(700);
    assert.equal((await themeState(page)).attribute, null, "other console pages stay unthemed");
    assert.equal((await capOf(page, "section.rounded-2xl")).content, "none", "console cards carry no snow cap");

    // The same browser on the store gets the theme.
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForFunction(() => document.documentElement.dataset.siteTheme === "christmas" && document.querySelector(".site-theme-snowfall"));

    await page.goto(`${base}/superadmin/site-theme`);
    await page.getByRole("radio", { name: /Default/ }).check();
    await page.getByRole("button", { name: "Save theme" }).click();
    await page.getByRole("status").filter({ hasText: "default theme is back" }).waitFor();
    assert.deepEqual(state.saved.at(-1), { theme: "default", endsOn: null });
    await page.goto(base);
    await page.locator(".store-product-card").first().waitFor();
    await page.waitForTimeout(700);
    assert.equal((await themeState(page)).attribute, null, "store is back on the default look");
    await page.goto(`${base}/superadmin/site-theme`);

    // An expired theme is reported as ended, and the date field is ready for a new one.
    state.adminSettings = { theme: "christmas", endsOn: "2001-12-26", activeTheme: "default", expired: true };
    await page.reload();
    await page.getByText("Christmas ended on 26 Dec 2001").waitFor();
    assert.equal(await page.getByLabel("Switch back to default after").inputValue(), "");
    await context.close();
  }

  // 6. Admins without the super-admin role cannot open the page.
  {
    const { context } = await openContext({ theme: { theme: "default" }, role: "ADMIN" });
    const page = await context.newPage();
    await page.goto(`${base}/superadmin/site-theme`);
    await page.waitForTimeout(700);
    assert.ok(!page.url().includes("/superadmin/site-theme"), "admin is redirected away");
    await context.close();
  }

  assert.deepEqual(errors, [], "no page errors");
  console.log(`Site theme checks passed. Screenshots: ${out}`);
} finally {
  await browser.close();
}
