import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_THEME, cacheTheme, describeLiveTheme, formatThemeDate, hasEnded, isConsolePath, readCachedTheme, resolveThemeKey, todayIso,
} from "./model.js";

const themes = [{ key: "christmas", label: "Christmas" }];
const keys = themes.map((theme) => theme.key);
const memoryStorage = () => {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)), removeItem: (k) => values.delete(k) };
};

test("only themes this build can draw are applied", () => {
  assert.equal(resolveThemeKey("christmas", keys), "christmas");
  assert.equal(resolveThemeKey("diwali", keys), DEFAULT_THEME);
  assert.equal(resolveThemeKey(undefined, keys), DEFAULT_THEME);
  assert.equal(resolveThemeKey(["christmas"], keys), DEFAULT_THEME);
});

test("only customer pages are themed, never the admin or super-admin console", () => {
  for (const path of ["/admin", "/admin/orders", "/superadmin", "/superadmin/site-theme", "/superadmin/innovation/4/preview"]) assert.equal(isConsolePath(path), true, path);
  for (const path of ["/", "/products/esp32-1", "/client/orders", "/login", "/our-products", "/administration", "/superadmins", "", undefined]) assert.equal(isConsolePath(path), false, String(path));
});

test("a theme shows through its last day and ends the day after", () => {
  assert.equal(hasEnded("2026-12-26", "2026-12-26"), false);
  assert.equal(hasEnded("2026-12-26", "2026-12-27"), true);
  assert.equal(hasEnded(null, "2027-01-01"), false);
  assert.equal(hasEnded("not a date", "2027-01-01"), false);
  assert.equal(todayIso(new Date(2026, 0, 5)), "2026-01-05");
});

test("returning visitors get the remembered theme until it ends", () => {
  const storage = memoryStorage();
  assert.equal(readCachedTheme(storage, keys, "2026-12-20"), DEFAULT_THEME);
  cacheTheme(storage, { theme: "christmas", endsOn: "2026-12-26" });
  assert.equal(readCachedTheme(storage, keys, "2026-12-20"), "christmas");
  assert.equal(readCachedTheme(storage, keys, "2026-12-27"), DEFAULT_THEME);
  cacheTheme(storage, { theme: DEFAULT_THEME, endsOn: null });
  assert.equal(readCachedTheme(storage, keys, "2026-12-20"), DEFAULT_THEME);
  storage.setItem("siteTheme", "{broken");
  assert.equal(readCachedTheme(storage, keys, "2026-12-20"), DEFAULT_THEME);
  assert.doesNotThrow(() => cacheTheme({ setItem() { throw new Error("quota"); }, removeItem() {} }, { theme: "christmas" }));
});

test("settings page explains what customers see", () => {
  assert.equal(formatThemeDate("2026-12-26"), "26 Dec 2026");
  assert.equal(formatThemeDate(null), "");
  assert.match(describeLiveTheme({ theme: "default" }, themes), /default theme/);
  assert.match(describeLiveTheme({ theme: "christmas", endsOn: "2026-12-26" }, themes, "2026-12-20"), /Christmas theme until 26 Dec 2026/);
  assert.match(describeLiveTheme({ theme: "christmas", endsOn: null }, themes), /until you switch it off/);
  assert.match(describeLiveTheme({ theme: "christmas", endsOn: "2026-12-26", expired: true }, themes), /ended on 26 Dec 2026/);
  assert.match(describeLiveTheme({ theme: "pongal" }, themes), /not available/);
  assert.match(describeLiveTheme([], themes), /default theme/);
});
