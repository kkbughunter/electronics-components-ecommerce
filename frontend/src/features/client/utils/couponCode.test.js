import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCouponCode } from "./couponCode.js";

test("coupon code input is trimmed and normalized before quote or checkout", () => {
  assert.equal(normalizeCouponCode(" ship-free "), "SHIP-FREE");
  assert.equal(normalizeCouponCode("   "), "");
});
