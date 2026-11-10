import test from "node:test";
import assert from "node:assert/strict";
import {
  getMobileHeaderVisibility,
  getNextMobileHeaderState,
} from "./mobileHeaderVisibility.js";

test("keeps the header visible near the top", () => {
  assert.equal(
    getMobileHeaderVisibility({ currentY: 20, previousY: 80, isHidden: true }),
    false,
  );
});

test("hides after a deliberate downward scroll", () => {
  assert.equal(
    getMobileHeaderVisibility({ currentY: 120, previousY: 100, isHidden: false }),
    true,
  );
});

test("reveals after a deliberate upward scroll", () => {
  assert.equal(
    getMobileHeaderVisibility({ currentY: 100, previousY: 120, isHidden: true }),
    false,
  );
});

test("ignores small scroll jitter", () => {
  assert.equal(
    getMobileHeaderVisibility({ currentY: 106, previousY: 100, isHidden: true }),
    true,
  );
  assert.equal(
    getMobileHeaderVisibility({ currentY: 94, previousY: 100, isHidden: false }),
    false,
  );
});

test("never hides outside the mobile breakpoint", () => {
  assert.equal(
    getNextMobileHeaderState({
      isMobile: false,
      hasHeaderFocus: false,
      currentY: 120,
      previousY: 100,
      isHidden: true,
    }),
    false,
  );
});

test("keeps the header visible while a control inside it has focus", () => {
  assert.equal(
    getNextMobileHeaderState({
      isMobile: true,
      hasHeaderFocus: true,
      currentY: 120,
      previousY: 100,
      isHidden: false,
    }),
    false,
  );
});
