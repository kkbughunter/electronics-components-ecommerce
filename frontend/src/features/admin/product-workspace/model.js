/** Pure helpers for the super-admin product workspace (/superadmin/products/:id/edit). */

export const TABS = [
  { key: "details", label: "Details & photos" },
  { key: "tax", label: "Tax & billing" },
  { key: "vendors", label: "Vendors" },
  { key: "history", label: "Stock & history" },
];
export const tabFrom = (value) => (TABS.some((tab) => tab.key === value) ? value : "details");

export const GST_RATES = ["0", "5", "12", "18", "28"];
export const UNITS = ["PCS", "NOS", "SET", "PKT", "PAIR", "MTR", "KG", "BOX"];
export const validHsn = (value) => /^(\d{4}|\d{6}|\d{8})$/.test(String(value || "").trim());

const round = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const number = (value) => (value === null || value === undefined || value === "" ? null : Number(value));

/**
 * PUT /api/products/{id} replaces every editable field, so quick actions send the current
 * product with only their own fields changed. expectedStockQuantity guards against a sale
 * changing stock between loading the page and saving.
 */
export function updatePayload(product, patch = {}) {
  const next = { ...product, ...patch };
  const price = Number(next.price);
  return {
    name: String(next.name || "").trim(),
    description: next.description ? String(next.description).trim() || null : null,
    price,
    maxPrice: number(next.maxPrice) ?? price,
    gstPercentage: Number(next.gstPercentage),
    stockQuantity: Number(next.stockQuantity),
    expectedStockQuantity: Number(product.stockQuantity),
    widthCm: Number(next.widthCm ?? 0),
    heightCm: Number(next.heightCm ?? 0),
    weightKg: Number(next.weightKg ?? 0),
    categoryId: next.categoryId ? Number(next.categoryId) : null,
    mainImageUploadId: next.mainImageUploadId || null,
    productTag: next.productTag || null,
  };
}

/** New stock for "set to", "add" or "remove"; null when the result would be invalid. */
export function stockAfter(current, mode, quantity) {
  const amount = Number(quantity);
  if (quantity === "" || !Number.isInteger(amount) || amount < 0) return null;
  const result = mode === "add" ? Number(current) + amount : mode === "remove" ? Number(current) - amount : amount;
  return result < 0 ? null : result;
}

/** Per-unit tax on a GST-exclusive price: CGST + SGST within the shop's state, IGST outside it. */
export function taxPreview(price, rate) {
  const taxable = round(price || 0);
  const gst = round((taxable * Number(rate || 0)) / 100);
  const central = round(Math.floor((gst / 2) * 100) / 100);
  return { taxable, gst, central, state: round(gst - central), total: round(taxable + gst) };
}

export const perPiece = (unitPrice, pieces) => round(Number(unitPrice || 0) / Math.max(1, Number(pieces || 1)));

/** Things that block selling or billing, each pointing at the tab that fixes it. */
export function attention({ product, billing, mappings, policy }) {
  const items = [];
  if (!product) return items;
  if (product.isActive === false) items.push({ key: "inactive", label: "Hidden from the store (inactive)", tab: "details" });
  if (Number(product.stockQuantity) <= 0) items.push({ key: "stock", label: "Out of stock", tab: "history" });
  if (billing && !validHsn(billing.hsnCode)) items.push({ key: "hsn", label: "HSN code missing: needed for live tax invoices", tab: "tax" });
  if (mappings && !mappings.some((item) => item.active)) items.push({ key: "vendor", label: "No active vendor for re-ordering", tab: "vendors" });
  if (policy?.purchaseCost != null && Number(product.price) <= Number(policy.purchaseCost))
    items.push({ key: "price", label: "Selling price is not above the policy cost", tab: "details" });
  return items;
}

export const sourceLabel = (source) => {
  const text = String(source || "Adjustment").replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const dateTime = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
