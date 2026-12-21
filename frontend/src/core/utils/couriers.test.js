import assert from "node:assert/strict";
import test from "node:test";
import { COURIERS, courierFor, couriersForShippingMethod, isValidAwbNumber, normalizeAwbNumber, requestedCouriers } from "./couriers.js";

test("each courier links to its tracking page", () => {
  assert.deepEqual(Object.fromEntries(COURIERS.map((c) => [c.value, c.trackingUrl])), {
    ST_COURIER: "https://stcourier.com/track/shipment",
    PROFESSIONAL_COURIER: "https://trackcourier.io/professional-courier-tracking",
    DELHIVERY: "https://www.delhivery.com/tracking",
    XPRESSBEES: "https://www.xpressbees.com/shipment/tracking",
  });
  assert.equal(courierFor("DELHIVERY").label, "Delhivery");
  assert.equal(courierFor("UNKNOWN"), null);
  assert.equal(courierFor(null), null);
});

test("the customer's checkout choice is listed first", () => {
  assert.deepEqual(couriersForShippingMethod("ONLINE_COURIER").map((c) => c.value), ["DELHIVERY", "XPRESSBEES", "ST_COURIER", "PROFESSIONAL_COURIER"]);
  assert.deepEqual(couriersForShippingMethod("ST_PROFESSIONAL_COURIER").map((c) => c.value), ["ST_COURIER", "PROFESSIONAL_COURIER", "DELHIVERY", "XPRESSBEES"]);
  assert.deepEqual(couriersForShippingMethod(null).map((c) => c.value), COURIERS.map((c) => c.value));
  assert.equal(requestedCouriers("ST_PROFESSIONAL_COURIER"), "ST Courier or Professional Courier");
  assert.equal(requestedCouriers(null), "");
});

test("AWB numbers are cleaned and checked like the server does", () => {
  assert.equal(normalizeAwbNumber(" 1234 5678\t9012 "), "123456789012");
  assert.equal(normalizeAwbNumber("xb-99887766"), "XB-99887766");
  assert.equal(normalizeAwbNumber(null), "");
  assert.ok(isValidAwbNumber("1234"));
  assert.ok(isValidAwbNumber(" xb-9988 7766 "));
  assert.ok(!isValidAwbNumber("123"));
  assert.ok(!isValidAwbNumber("12#45"));
  assert.ok(!isValidAwbNumber("9".repeat(41)));
});
