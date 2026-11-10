import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(
  new URL("../../../core/assets/css/storefront.css", import.meta.url),
  "utf8",
);

test("mobile product cards override the desktop minimum height", () => {
  const mobileStart = css.indexOf("@media (max-width: 767px)");
  const nextBreakpoint = css.indexOf("@media (max-width: 520px)", mobileStart);
  const mobileCss = css.slice(
    mobileStart,
    nextBreakpoint === -1 ? css.length : nextBreakpoint,
  );

  assert.match(
    mobileCss,
    /\.store-product-card\s*\{[^}]*min-height:\s*0;/s,
  );
});
