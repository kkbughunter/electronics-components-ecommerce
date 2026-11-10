import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(
  new URL("../../../core/assets/css/storefront.css", import.meta.url),
  "utf8",
);

test("collection artwork uses a smaller circular frame and circular image", () => {
  assert.match(
    css,
    /\.store-collection-art\s*\{[^}]*max-width:\s*144px;[^}]*border-radius:\s*50%;/s,
  );
  assert.match(
    css,
    /\.store-collection-art\s*>\s*\.store-product-image\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*cover;[^}]*border-radius:\s*50%;/s,
  );
});
