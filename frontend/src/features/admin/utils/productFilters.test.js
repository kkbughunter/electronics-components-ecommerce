import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_PRODUCT_FILTERS, countActiveProductFilters, toProductQueryParams } from "./productFilters.js";

test("unset filters are not sent to the API", () => {
  const params = toProductQueryParams({ q: "", page: 2, size: 20, sort: "", ...EMPTY_PRODUCT_FILTERS });
  assert.deepEqual(params, { page: 2, size: 20 });
});

test("set filters are sent with their API values", () => {
  const params = toProductQueryParams({
    q: "esp",
    page: 0,
    size: 20,
    sort: "price_asc",
    ...EMPTY_PRODUCT_FILTERS,
    status: "ACTIVE",
    stock: "LOW",
    categoryId: "7",
    gst: "18",
    minPrice: "100",
    tag: "NONE",
  });
  assert.deepEqual(params, {
    q: "esp",
    page: 0,
    size: 20,
    sort: "price_asc",
    status: "ACTIVE",
    stock: "LOW",
    categoryId: "7",
    gst: "18",
    minPrice: "100",
    tag: "NONE",
  });
});

test("counts only filters that differ from the default", () => {
  assert.equal(countActiveProductFilters({ ...EMPTY_PRODUCT_FILTERS }), 0);
  assert.equal(countActiveProductFilters({ ...EMPTY_PRODUCT_FILTERS, status: "ACTIVE", maxPrice: "500" }), 2);
});
