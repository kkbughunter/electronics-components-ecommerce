export const PRODUCT_CSV_COLUMNS = ["productId", "expectedStockQuantity", "name", "description", "price", "maxPrice", "gstPercentage",
  "stockQuantity", "widthCm", "heightCm", "weightKg", "mainImageUploadId", "productTag", "categoryId", "isActive"];
const CREATION_COLUMNS = ["hsnCode", "vendorId", "vendorProductName", "vendorUnit", "piecesPerUnit", "purchaseUnitPrice"];
const ALL_COLUMNS = [...PRODUCT_CSV_COLUMNS, ...CREATION_COLUMNS];
const dangerous = /^(?:'|\s*[=+\-@]|[\t\r\n])/;

function cell(value) {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && dangerous.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function exportProductsCsv(rows) {
  return "\uFEFF" + [ALL_COLUMNS.join(","), ...rows.map(({ productId, product, expectedStockQuantity }) =>
    ALL_COLUMNS.map(key => cell(key === "productId" ? productId : key === "expectedStockQuantity" ? (expectedStockQuantity ?? (productId ? product.stockQuantity : null)) : product[key])).join(","))].join("\r\n");
}

function readCsv(source) {
  const rows = [];
  let row = [], value = "", quoted = false, closed = false;
  const text = source.replace(/^\uFEFF/, "");
  const pushCell = () => { row.push(value); value = ""; closed = false; };
  const pushRow = () => { pushCell(); if (row.some(item => item.trim())) rows.push(row); row = []; };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { value += '"'; index++; }
        else { quoted = false; closed = true; }
      } else value += char;
    } else if (char === ",") pushCell();
    else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      pushRow();
    } else if (char === '"' && !value && !closed) quoted = true;
    else {
      if (closed || char === '"') throw new Error(`Invalid quote near CSV row ${rows.length + 1}.`);
      value += char;
    }
  }
  if (quoted) throw new Error("Unclosed quote in CSV file.");
  if (value || row.length || closed) pushRow();
  return rows;
}

export function parseProductsCsv(source) {
  const [header, ...rows] = readCsv(source);
  if (!header) throw new Error("The CSV file is empty.");
  const columns = header.map(value => value.trim());
  if (new Set(columns).size !== columns.length) throw new Error("Duplicate column headings.");
  for (const name of PRODUCT_CSV_COLUMNS) if (!columns.includes(name)) throw new Error(`Missing required column: ${name}. Keep every template heading, even for blank values.`);
  for (const name of columns) if (!ALL_COLUMNS.includes(name)) throw new Error(`Unknown column: ${name}. Use the product CSV template.`);
  if (!rows.length || rows.length > 500) throw new Error("Import between 1 and 500 products per file.");
  const ids = new Set();
  return rows.map((values, index) => {
    const fail = message => { throw new Error(`CSV row ${index + 2}: ${message}`); };
    if (values.length !== columns.length) fail("Column count does not match the header.");
    const data = Object.fromEntries(columns.map((key, col) => {
      let value = values[col];
      if (value.startsWith("'") && dangerous.test(value.slice(1))) value = value.slice(1);
      return [key, value];
    }));
    const number = (key, optional = false, integer = false) => {
      const value = (data[key] || "").trim();
      if (!value && optional) return null;
      if (!/^\d+(?:\.\d+)?$/.test(value)) fail(`${key} must be a non-negative number.`);
      const result = Number(value);
      if (!Number.isFinite(result) || (integer && !Number.isSafeInteger(result))) fail(`${key} must be a valid ${integer ? "whole number" : "number"}.`);
      return result;
    };
    const productId = number("productId", true, true);
    if (productId != null && productId < 1) fail("productId must be positive or blank for a new product.");
    if (productId != null && ids.has(productId)) fail(`Duplicate productId ${productId}.`);
    if (productId != null) ids.add(productId);
    if (!data.name?.trim()) fail("name is required.");
    const active = (data.isActive || "").trim().toLowerCase();
    if (!["", "true", "false"].includes(active)) fail("isActive must be true, false or blank.");
    const tag = data.productTag?.trim() || null;
    if (tag && !["FLASH_SALES", "TRENDING_PRODUCTS"].includes(tag)) fail("productTag must be FLASH_SALES, TRENDING_PRODUCTS or blank.");
    const supplier = {};
    if (productId == null) {
      if (!/^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(data.hsnCode || "")) fail("A 4, 6 or 8 digit hsnCode is required for new products.");
      for (const key of ["vendorProductName", "vendorUnit"]) if (!data[key]?.trim()) fail(`${key} is required for new products.`);
      if (!data.description?.trim()) fail("description is required for new products.");
      if (!number("categoryId", true, true)) fail("categoryId is required for new products.");
      supplier.hsnCode = data.hsnCode;
      supplier.vendorId = number("vendorId", false, true);
      supplier.vendorProductName = data.vendorProductName.trim();
      supplier.vendorUnit = data.vendorUnit.trim();
      supplier.piecesPerUnit = number("piecesPerUnit", false, true);
      supplier.purchaseUnitPrice = number("purchaseUnitPrice");
      if (!supplier.vendorId || !supplier.piecesPerUnit) fail("vendorId and piecesPerUnit must be positive.");
    }
    return { productId, expectedStockQuantity: number("expectedStockQuantity", true, true), product: {
      ...supplier,
      name: data.name.trim(), description: data.description || "", price: number("price"), maxPrice: number("maxPrice", true),
      gstPercentage: number("gstPercentage"), stockQuantity: number("stockQuantity", false, true),
      widthCm: number("widthCm"), heightCm: number("heightCm"), weightKg: number("weightKg"),
      mainImageUploadId: data.mainImageUploadId?.trim() || null, productTag: tag,
      categoryId: number("categoryId", true, true), isActive: active === "" ? null : active === "true",
    } };
  });
}
