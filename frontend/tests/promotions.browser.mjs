// Uses mocked API responses only; no real orders or emails are sent.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge", headless: true });
const page = await browser.newPage();
let banners = [];
let sliders = [];
const errors = [];
page.on("pageerror", error => errors.push(error.message));
await page.route("**/api/**", route => {
  if (!["xhr", "fetch"].includes(route.request().resourceType())) return route.continue();
  const path = new URL(route.request().url()).pathname;
  const data = path.includes("main-banners") ? banners
    : path.includes("home-sliders") ? sliders
      : path.includes("products") ? { content: [], totalPages: 0, totalElements: 0 }
        : [];
  return route.fulfill({ json: { data } });
});
await page.route("https://fixture.test/**", route => route.fulfill({
  contentType: "image/svg+xml",
  body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="500"><rect width="1600" height="500" fill="#568eaf"/><circle cx="1200" cy="250" r="180" fill="#b7edd4"/></svg>',
}));
const base = process.env.STOREFRONT_URL || "http://127.0.0.1:5173";
try {
  await page.goto(base);
  await page.getByRole("heading", { name: "Your next big idea. Starts with a small part." }).waitFor();
  assert.equal(await page.locator(".store-hero").getByRole("link", { name: "Browse categories" }).getAttribute("href"), "#categories");
  banners = [
    { mainBannerId: 1, headline: "Build your next invention", imageUrl: "https://fixture.test/banner.svg", primaryCtaLabel: "Shop boards", primaryCtaUrl: "/?category=1#products" },
    { mainBannerId: 2, headline: "Discover sensors", imageUrl: "https://fixture.test/sensors.svg", primaryCtaLabel: "Shop sensors" },
    { mainBannerId: 3, headline: "Inactive promotion", isActive: false },
  ];
  sliders = [
    { homeSliderId: 1, title: "Workbench essentials", imageUrl: "https://fixture.test/slider.svg", ctaLabel: "Explore tools" },
    { homeSliderId: 2, title: "Connect your project", imageUrl: "https://fixture.test/connect.svg", ctaLabel: "Explore connectors" },
  ];
  await page.goto(base);
  const hero = page.locator(".store-promotion-hero");
  const slider = page.locator(".store-promotion-campaign");
  await hero.getByRole("heading", { name: "Build your next invention" }).waitFor();
  assert.equal(await page.getByText("FOR THE MAKERS. THE THINKERS. THE BUILDERS.").count(), 0);
  assert.equal(await hero.getByText("Inactive promotion").count(), 0);
  await hero.getByRole("button", { name: "Pause", exact: true }).click();
  await slider.getByRole("button", { name: "Pause", exact: true }).click();
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    for (const region of [hero, slider]) {
      const geometry = await region.locator(".is-active").evaluate(el => {
        const image = el.querySelector("img");
        const bounds = el.getBoundingClientRect();
        const imageBounds = image.getBoundingClientRect();
        const copy = el.querySelector(".store-promotion-copy");
        return { fit: getComputedStyle(image).objectFit, width: bounds.width, imageWidth: imageBounds.width,
          height: bounds.height, imageHeight: imageBounds.height,
          imageRatio: image.naturalWidth / image.naturalHeight,
          copyWidth: copy.getBoundingClientRect().width,
          copyBlur: getComputedStyle(copy).backdropFilter,
          imageBlur: getComputedStyle(image).filter,
          slideBlur: getComputedStyle(el).backdropFilter,
          duration: getComputedStyle(el).transitionDuration };
      });
      assert.equal(geometry.fit, "contain");
      assert.equal(geometry.imageWidth, geometry.width);
      assert.ok(Math.abs(geometry.imageWidth / geometry.imageHeight - geometry.imageRatio) < 0.01, "Image keeps its original aspect ratio");
      assert.ok(geometry.copyWidth < geometry.width, "Readability panel does not cover the entire image");
      assert.equal(geometry.copyBlur, "blur(6px)");
      assert.equal(geometry.imageBlur, "none");
      assert.equal(geometry.slideBlur, "none");
      assert.ok(geometry.duration.includes("0.65s"));
    }
    await hero.screenshot({ path: join(tmpdir(), `villpo-promotion-${width}.png`) });
  }
  await hero.getByRole("button", { name: "Next promotion", exact: true }).click();
  await hero.getByRole("heading", { name: "Discover sensors" }).waitFor();
  assert.equal(await hero.getByRole("button", { name: "Shop boards" }).count(), 0, "Hidden slide is not accessible");
  await slider.getByRole("button", { name: "Next promotion", exact: true }).click();
  await slider.getByRole("heading", { name: "Connect your project" }).waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await hero.locator(".is-active").evaluate(el => getComputedStyle(el).transitionDuration), "0s");
  await hero.getByRole("button", { name: "Previous promotion", exact: true }).click();
  await hero.getByRole("button", { name: "Shop boards" }).click();
  await page.waitForURL("**/?category=1#products");
  assert.deepEqual(errors, []);
  console.log("PASS: default content, inactive banners, overlay image containment at 3 widths, both carousel controls, hidden-slide accessibility, reduced motion, CTA navigation.");
} finally {
  await browser.close();
}
