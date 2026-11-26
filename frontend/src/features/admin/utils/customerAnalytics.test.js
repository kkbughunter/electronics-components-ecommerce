import assert from "node:assert/strict";
import test from "node:test";
import { buildCustomerAnalytics } from "./customerAnalytics.js";

test("builds zero-filled monthly registrations for the trailing year", () => {
  const customers = [
    { customerId: 1, createdAt: "2026-01-12T08:00:00", isActive: true, state: "Tamil Nadu" },
    { customerId: 2, createdAt: "2026-11-01T08:00:00", isActive: true, state: "Kerala" },
    { customerId: 3, createdAt: "2025-11-20T08:00:00", isActive: true, state: "Karnataka" },
  ];

  const result = buildCustomerAnalytics(customers, 12, new Date("2026-11-26T12:00:00+05:30"));

  assert.equal(result.monthlyRegistrations.length, 12);
  assert.deepEqual(result.monthlyRegistrations.slice(0, 2).map(point => [point.key, point.count]), [["2025-12", 0], ["2026-01", 1]]);
  assert.deepEqual(result.monthlyRegistrations.at(-1), { key: "2026-11", label: "Nov", count: 1 });
  assert.equal(result.totalRegistrations, 2);
});

test("groups active customers registered in range by location", () => {
  const customers = [
    { createdAt: "2026-04-01T08:00:00", isActive: true, state: "Tamil Nadu" },
    { createdAt: "2026-05-01T08:00:00", isActive: true, state: " tamil nadu " },
    { createdAt: "2026-06-01T08:00:00", isActive: false, state: "Kerala" },
    { createdAt: "2026-07-01T08:00:00", isActive: true, state: "" },
    { createdAt: "2025-01-01T08:00:00", isActive: true, state: "Karnataka" },
  ];

  const result = buildCustomerAnalytics(customers, 12, new Date("2026-11-26T12:00:00+05:30"));

  assert.deepEqual(result.activeByLocation, [
    { location: "Tamil Nadu", count: 2 },
    { location: "Unknown", count: 1 },
  ]);
  assert.equal(result.activeCustomers, 3);
});

test("supports shorter month ranges while keeping the current month", () => {
  const customers = [
    { createdAt: "2026-09-01T08:00:00", isActive: true, state: "Kerala" },
    { createdAt: "2026-08-31T08:00:00", isActive: true, state: "Kerala" },
  ];

  const result = buildCustomerAnalytics(customers, 3, new Date("2026-11-26T12:00:00+05:30"));

  assert.deepEqual(result.monthlyRegistrations.map(point => point.key), ["2026-09", "2026-10", "2026-11"]);
  assert.equal(result.totalRegistrations, 1);
});
