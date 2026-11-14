import { useRef, useState } from "react";
import productApi from "../../../core/api/productApi";
import AdminRightPanel from "./AdminRightPanel";
import { exportProductsCsv, parseProductsCsv } from "../utils/productCsv";

function downloadCsv(name, csv) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProductTransfer({ onImported }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const input = useRef(null);
  const buttonClass = "h-10 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] disabled:opacity-50";

  const exportAll = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const response = await productApi.exportProducts();
      const products = response.data.data;
      downloadCsv("products.csv", exportProductsCsv(products));
      setSuccess(`Exported ${products.length} products.`);
    } catch (err) { setError(err.response?.data?.message || "Could not export products. Please try again."); }
    finally { setBusy(false); }
  };

  const selectFile = async (event) => {
    const file = event.target.files?.[0];
    setRows([]); setError(""); setSuccess("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose a CSV file smaller than 5 MB.");
      setRows(parseProductsCsv(await file.text()));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const importRows = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const response = await productApi.importProducts(rows);
      const { created, updated } = response.data.data;
      setSuccess(`Imported successfully: ${created} created, ${updated} updated.`);
      setRows([]);
      if (input.current) input.current.value = "";
      onImported();
    } catch (err) {
      setError(err.response?.data?.message || "Import could not be confirmed. Refresh or export the catalog before retrying to avoid duplicates.");
    } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" disabled={busy} className={buttonClass} onClick={exportAll}>Export products</button>
      <button type="button" disabled={busy} className={buttonClass} onClick={() => { setOpen(true); setError(""); setSuccess(""); }}>Import products</button>
      {!open && error && <p role="alert" className="w-full text-right text-xs text-red-700">{error}</p>}
      {!open && success && <p role="status" className="w-full text-right text-xs text-emerald-700">{success}</p>}
      <AdminRightPanel isOpen={open} title="Import products" subtitle="Upload a CSV to create or update your catalog." busy={busy} onClose={() => setOpen(false)}>
        <div className="space-y-4 text-sm text-slate-700">
          <p>Use an exported CSV or download the template. Leave productId blank to create a product; keep an existing ID to update it. All rows are saved together after validation.</p>
          <p>Keep every template column. Up to 500 products and 5 MB per file. categoryId must match an existing category. Existing image references are supported; upload new images from the product editor. Blank optional fields clear their values. Blank isActive keeps an existing product’s status; new products are saved inactive until images are added and activation checks pass. New rows require hsnCode, vendorId, vendorProductName, vendorUnit, piecesPerUnit, purchaseUnitPrice, description and categoryId. Supplier columns are ignored on existing-product updates.</p>
          <button type="button" className={buttonClass} onClick={() => downloadCsv("product-import-template.csv", exportProductsCsv([]))}>Download CSV template</button>
          <label className="block font-semibold">Product CSV
            <input ref={input} type="file" accept=".csv,text/csv" disabled={busy} onChange={selectFile} className="mt-2 block w-full text-sm" />
          </label>
          {error && <p role="alert" className="admin-feedback is-error">{error}</p>}
          {success && <p role="status" className="admin-feedback is-success">{success}</p>}
          {rows.length > 0 && <>
            <p className="font-semibold">Ready to import: {rows.filter(row => row.productId == null).length} new, {rows.filter(row => row.productId != null).length} updates.</p>
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs"><thead><tr><th className="p-2">Action</th><th className="p-2">Product</th><th className="p-2">Price</th><th className="p-2">Stock</th></tr></thead>
                <tbody>{rows.map((row, index) => <tr key={index} className="border-t border-slate-100">
                  <td className="p-2">{row.productId == null ? "Create" : `Update #${row.productId}`}</td><td className="p-2">{row.product.name}</td><td className="p-2">{row.product.price}</td><td className="p-2">{row.product.stockQuantity}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <button type="button" disabled={busy} onClick={importRows} className="rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Importing…" : `Import ${rows.length} products`}</button>
          </>}
        </div>
      </AdminRightPanel>
    </>
  );
}
