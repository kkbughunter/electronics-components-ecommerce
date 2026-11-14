import test from "node:test";
import assert from "node:assert/strict";
import { exportProductsCsv, parseProductsCsv } from "./productCsv.js";
import { promotionExpiry } from "./promotionExpiry.js";

const product = { name: 'Board, "Mini"', description: "Line one\nLine two", price: 125.50,
  maxPrice: 150, gstPercentage: 18, stockQuantity: 12, widthCm: 5, heightCm: 3, weightKg: 0.025,
  categoryId: 2, mainImageUploadId: null, productTag: "TRENDING_PRODUCTS", isActive: false };

test("CSV round-trips quoted text, newlines, IDs, inactive state and numeric values", () => {
  assert.deepEqual(parseProductsCsv(exportProductsCsv([{ productId: 42, product }])), [{ productId: 42, expectedStockQuantity: 12, product }]);
});
test("CSV export neutralizes spreadsheet formulas without changing reimported text", () => {
  for (const name of ["=HYPERLINK(1)", "+1+1", " @SUM(1)", "'=literal"]) {
    const csv = exportProductsCsv([{ productId: null, product: { ...product, name, hsnCode: "85340000", vendorId: 7, vendorProductName: "Board", vendorUnit: "PCS", piecesPerUnit: 1, purchaseUnitPrice: 10 } }]);
    assert.ok(csv.includes("'"));
    assert.equal(parseProductsCsv(csv)[0].product.name, name.trim());
  }
});
test("CSV rejects invalid numbers, booleans, duplicate IDs and malformed quotes", () => {
  const csv = exportProductsCsv([{ productId: 42, product }]);
  assert.throws(() => parseProductsCsv(csv.replace("125.5", "n/a")), /row 2.*price/i);
  assert.throws(() => parseProductsCsv(csv.replace("false", "maybe")), /isActive/);
  assert.throws(() => parseProductsCsv(exportProductsCsv([{ productId: 42, product }, { productId: 42, product }])) , /duplicate/i);
  assert.throws(() => parseProductsCsv('name,price\n"unfinished'), /quote/i);
  assert.throws(() => parseProductsCsv("name,price\nBoard,5"), /missing/i);
});
test("expiry distinguishes unscheduled, expired, hours remaining and rounded-up days", () => {
  const now = Date.parse("2026-11-13T12:00:00Z");
  assert.equal(promotionExpiry(null, now), "No end date");
  assert.equal(promotionExpiry("2026-11-13T12:00:00Z", now), "Ended");
  assert.equal(promotionExpiry("2026-11-13T18:00:00Z", now), "Less than 1 day left");
  assert.equal(promotionExpiry("2026-11-15T13:00:00Z", now), "3 days left");
  assert.equal(promotionExpiry("bad", now), "Invalid end date");
});
test("updates require complete headers and blank status does not reactivate a product", () => {
  assert.throws(() => parseProductsCsv("productId,name,price,gstPercentage,stockQuantity,widthCm,heightCm,weightKg\n42,Board,5,18,1,2,3,0.1"), /Missing required column/);
  const csv = exportProductsCsv([{ productId: 42, product: { ...product, isActive: null } }]);
  assert.equal(parseProductsCsv(csv)[0].product.isActive, null);
});

test("new CSV products require supplier and HSN while legacy updates remain supported", () => {
  assert.throws(() => parseProductsCsv(exportProductsCsv([{productId: null, product}])), /hsnCode/);
  const data = { ...product, hsnCode: "85340000", vendorId: 7, vendorProductName: "Board", vendorUnit: "BOX", piecesPerUnit: 10, purchaseUnitPrice: 100 };
  assert.deepEqual(parseProductsCsv(exportProductsCsv([{productId: null, product: data}]))[0].product, data);
});
