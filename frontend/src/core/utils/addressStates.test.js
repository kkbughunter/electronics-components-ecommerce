import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findAddressesNeedingState,
  isValidIndianState,
  toAddressRequest,
} from "./addressStates.js";

const STATES = ["Karnataka", "Tamil Nadu"];

test("a saved state is valid only when it is in the list of Indian states", () => {
  assert.equal(isValidIndianState("Tamil Nadu", STATES), true);
  assert.equal(isValidIndianState("TN", STATES), false);
  assert.equal(isValidIndianState("", STATES), false);
});

test("only default addresses with an invalid state need updating", () => {
  const profile = {
    billingAddress: { state: "tn" },
    shippingAddress: { state: "Karnataka" },
  };
  assert.deepEqual(findAddressesNeedingState(profile, STATES), ["billingAddress"]);
});

test("nothing is flagged until the state list has loaded", () => {
  const profile = { billingAddress: { state: "tn" }, shippingAddress: { state: "" } };
  assert.deepEqual(findAddressesNeedingState(profile, []), []);
});

test("address requests carry the fixed country and only accepted fields", () => {
  const body = toAddressRequest({
    addressId: 7,
    fullName: "A",
    state: "Tamil Nadu",
    country: "Nepal",
    userId: 99,
    createdAt: "x",
  });
  assert.equal(body.country, "India");
  assert.equal(body.addressId, 7);
  assert.equal(body.state, "Tamil Nadu");
  assert.equal("userId" in body, false);
  assert.equal("createdAt" in body, false);
});
