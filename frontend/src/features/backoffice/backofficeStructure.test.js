import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const backofficeRoot = dirname(fileURLToPath(import.meta.url));

const expectedFiles = [
  "billing/BillDownloadButton.jsx",
  "billing/TaxBreakdown.jsx",
  "company/CompanyView.jsx",
  "customers/CustomersView.jsx",
  "finance/FinanceView.jsx",
  "pricing/PriceChangesView.jsx",
  "purchasing/PurchasesView.jsx",
  "reports/OverallReportView.jsx",
  "reports/OrderProfitView.jsx",
  "sales/SalesView.jsx",
  "shared/api.js",
  "shared/hooks.js",
  "shared/ui.jsx",
  "vendors/VendorItemsView.jsx",
  "vendors/VendorsView.jsx",
];

const formerRootFiles = expectedFiles.map((file) => file.split("/").at(-1));

test("backoffice production code is grouped by business domain", () => {
  for (const file of expectedFiles) {
    assert.ok(existsSync(join(backofficeRoot, file)), `Missing ${file}`);
  }

  for (const file of formerRootFiles) {
    assert.equal(existsSync(join(backofficeRoot, file)), false, `${file} is still at the module root`);
  }

  const directories = readdirSync(backofficeRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  assert.deepEqual(directories, [
    "billing",
    "company",
    "customers",
    "finance",
    "pricing",
    "purchasing",
    "reports",
    "sales",
    "shared",
    "vendors",
  ]);
});
