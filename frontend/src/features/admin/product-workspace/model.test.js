import { test } from "node:test";
import assert from "node:assert/strict";
import { attention, perPiece, stockAfter, tabFrom, taxPreview, updatePayload, validHsn } from "./model.js";

const product = {
  productId: 7, name: " ESP32 ", description: "", price: 450, maxPrice: null, gstPercentage: 18, stockQuantity: 12,
  widthCm: 5, heightCm: 2, weightKg: 0.05, categoryId: 3, mainImageUploadId: "img-1", productTag: null, isActive: true,
};

test("quick updates resend every field and guard the loaded stock", () => {
  const payload = updatePayload(product, { price: "499", stockQuantity: 20 });
  assert.equal(payload.name, "ESP32");
  assert.equal(payload.description, null);
  assert.equal(payload.price, 499);
  assert.equal(payload.maxPrice, 499, "an empty MRP falls back to the price");
  assert.equal(payload.stockQuantity, 20);
  assert.equal(payload.expectedStockQuantity, 12);
  assert.equal(payload.categoryId, 3);
  assert.equal(payload.mainImageUploadId, "img-1");
});

test("stock changes", () => {
  assert.equal(stockAfter(12, "add", "5"), 17);
  assert.equal(stockAfter(12, "remove", "5"), 7);
  assert.equal(stockAfter(12, "set", "0"), 0);
  assert.equal(stockAfter(12, "remove", "13"), null);
  assert.equal(stockAfter(12, "add", "1.5"), null);
  assert.equal(stockAfter(12, "add", ""), null);
});

test("tax preview splits GST into equal halves", () => {
  assert.deepEqual(taxPreview(450, 18), { taxable: 450, gst: 81, central: 40.5, state: 40.5, total: 531 });
  assert.deepEqual(taxPreview(99.99, 18), { taxable: 99.99, gst: 18, central: 9, state: 9, total: 117.99 });
  const odd = taxPreview(10.05, 5);
  assert.equal(odd.central + odd.state, odd.gst);
});

test("HSN, tabs and per-piece cost", () => {
  assert.ok(validHsn("8517") && validHsn("851762") && validHsn("85176290"));
  assert.ok(!validHsn("851") && !validHsn("85176") && !validHsn("") && !validHsn("85A7"));
  assert.equal(tabFrom("vendors"), "vendors");
  assert.equal(tabFrom("bogus"), "details");
  assert.equal(perPiece(500, 10), 50);
  assert.equal(perPiece(500, 0), 500);
});

test("attention lists what blocks selling or billing", () => {
  assert.deepEqual(attention({ product, billing: { hsnCode: "8517" }, mappings: [{ active: true }], policy: { purchaseCost: 300 } }), []);
  const keys = attention({ product: { ...product, isActive: false, stockQuantity: 0, price: 100 }, billing: { hsnCode: "" }, mappings: [{ active: false }], policy: { purchaseCost: 300 } }).map((item) => item.key);
  assert.deepEqual(keys, ["inactive", "stock", "hsn", "vendor", "price"]);
});
