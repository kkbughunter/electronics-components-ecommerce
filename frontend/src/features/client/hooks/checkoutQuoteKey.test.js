import test from "node:test";
import assert from "node:assert/strict";
import { checkoutQuoteKey } from "./checkoutQuoteKey.js";

test("checkout quote changes when a selected cart item's quantity changes", () => {
  const selectedIds = [12];
  const before = checkoutQuoteKey(selectedIds, [{ productId: 12, quantity: 1 }]);
  const after = checkoutQuoteKey(selectedIds, [{ productId: 12, quantity: 2 }]);
  assert.notEqual(after, before);
});

test("unselected cart item changes do not refresh the checkout quote", () => {
  const before = checkoutQuoteKey([12], [{ productId: 12, quantity: 1 }, { productId: 13, quantity: 1 }]);
  const after = checkoutQuoteKey([12], [{ productId: 12, quantity: 1 }, { productId: 13, quantity: 2 }]);
  assert.equal(after, before);
});
