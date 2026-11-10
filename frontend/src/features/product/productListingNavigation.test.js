import test from "node:test";
import assert from "node:assert/strict";
import { getProductListingDestination } from "./productListingNavigation.js";

test("returns admins to the admin product listing", () => {
  assert.equal(
    getProductListingDestination({ isAdmin: true, isCustomer: false }),
    "/admin/products",
  );
});

test("returns customers and guests to their storefront product listings", () => {
  assert.equal(
    getProductListingDestination({ isAdmin: false, isCustomer: true }),
    "/client#products",
  );
  assert.equal(
    getProductListingDestination({ isAdmin: false, isCustomer: false }),
    "/#products",
  );
});

test("retains a storefront listing location with filters", () => {
  assert.equal(
    getProductListingDestination({
      isAdmin: false,
      isCustomer: true,
      productListLocation: "/client?q=sensor&category=4#products",
    }),
    "/client?q=sensor&category=4#products",
  );
});

test("rejects a product detail location as a back destination", () => {
  assert.equal(
    getProductListingDestination({
      isAdmin: false,
      isCustomer: true,
      productListLocation: "/products/2",
    }),
    "/client#products",
  );
});
