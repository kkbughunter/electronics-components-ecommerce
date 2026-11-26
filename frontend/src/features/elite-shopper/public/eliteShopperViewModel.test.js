import assert from "node:assert/strict";
import test from "node:test";
import { amountLabel, eventPhase, prizeProductPath, rankLabel, standingProgress, winnerPodium } from "./eliteShopperViewModel.js";

test("hides another shopper amount when event visibility is off", () => {
  assert.equal(amountLabel(null), "Hidden");
  assert.match(amountLabel(15300), /15,300/);
});

test("labels future and completed event phases", () => {
  assert.equal(eventPhase({ status: "PUBLISHED", startAt: "2099-01-01T00:00:00Z", endAt: "2099-12-31T00:00:00Z" }, new Date("2026-01-01T00:00:00Z")), "Upcoming");
  assert.equal(eventPhase({ status: "COMPLETED", startAt: "2026-01-01T00:00:00Z", endAt: "2026-06-30T00:00:00Z" }), "Completed");
});

test("builds personal progress and prize product links", () => {
  assert.deepEqual(standingProgress({ amount: 11000, remainingAmount: 2000, nextPrizePosition: 2 }), { percent: 84.6, label: "₹2,000 to Prize 2" });
  assert.equal(prizeProductPath({ productId: 42 }), "/products/42");
});

test("shows authenticated shoppers without paid orders as not ranked", () => {
  assert.equal(rankLabel(0), "Not ranked");
  assert.equal(rankLabel(7), "#7");
});

test("keeps FIFO prize winners visible independently of leaderboard rank", () => {
  assert.deepEqual(winnerPodium([{ prizePosition: 3, rank: 15 }, { prizePosition: 1, rank: 12 }]).map(row => row.prizePosition), [1, 3]);
});
