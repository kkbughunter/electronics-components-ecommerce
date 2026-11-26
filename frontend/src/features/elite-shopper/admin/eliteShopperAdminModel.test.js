import assert from "node:assert/strict";
import test from "node:test";
import { isEditable, toEventRequest, validateEventForm } from "./eliteShopperAdminModel.js";

const form = {
  name: " Elite Shopper-2026 ", description: " Challenge ",
  startAt: "2026-07-01T00:00", endAt: "2026-12-31T23:59", showAmounts: true,
  prizes: [
    { position: 1, qualifyingAmount: "15000", prizeText: "Microcontroller", productId: "11" },
    { position: 2, qualifyingAmount: "13000", prizeText: "Actuator", productId: "12" },
    { position: 3, qualifyingAmount: "10000", prizeText: "Sensor", productId: "13" },
  ],
};

test("normalizes event form into the API contract", () => {
  const request = toEventRequest(form);
  assert.equal(request.name, "Elite Shopper-2026");
  assert.equal(request.prizes[0].qualifyingAmount, 15000);
  assert.equal(request.prizes[2].productId, 13);
  assert.match(request.startAt, /^2026-06-30T18:30:00/);
});

test("requires strictly descending prize amounts", () => {
  const invalid = { ...form, prizes: form.prizes.map((prize, index) => ({ ...prize, qualifyingAmount: index < 2 ? "15000" : "10000" })) };
  assert.equal(validateEventForm(invalid), "Prize amounts must decrease from first to third");
});

test("completed and cancelled events are read only", () => {
  assert.equal(isEditable("PUBLISHED"), true);
  assert.equal(isEditable("COMPLETED"), false);
  assert.equal(isEditable("CANCELLED"), false);
});
