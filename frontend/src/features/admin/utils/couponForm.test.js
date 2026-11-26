import test from "node:test";
import assert from "node:assert/strict";
import { couponToForm, couponToPayload } from "./couponForm.js";

test("coupon form normalizes codes, optional limits, money, and local timestamps", () => {
  const payload = couponToPayload({
    code: " ship-free ", description: " Launch ", enabled: true,
    activeFrom: "2026-11-26T10:00", activeUntil: "2026-12-01T18:30",
    minimumSubtotal: "499", globalUsageLimit: "", perCustomerUsageLimit: "2",
  });
  assert.equal(payload.code, "SHIP-FREE");
  assert.equal(payload.description, "Launch");
  assert.equal(payload.minimumSubtotal, 499);
  assert.equal(payload.globalUsageLimit, null);
  assert.equal(payload.perCustomerUsageLimit, 2);
  assert.match(payload.activeFrom, /^2026-11-26T/);
});

test("existing coupon values can be edited without changing its code", () => {
  const form = couponToForm({ code: "SHIP-FREE", enabled: false, minimumSubtotal: 100,
    activeFrom: "2026-11-26T04:30:00Z", activeUntil: "2026-12-01T13:00:00Z" });
  assert.equal(form.code, "SHIP-FREE");
  assert.equal(form.enabled, false);
  assert.equal(form.minimumSubtotal, "100");
  assert.equal(form.activeFrom.length, 16);
});
