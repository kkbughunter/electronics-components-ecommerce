import { useCallback, useEffect, useRef, useState } from "react";
import productApi from "../../../core/api/productApi";
import getApiErrorMessage from "../../../core/utils/apiError";

const emptyForm = { storeName: "", url: "", price: "", note: "", active: true };

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value || 0));

// Internal price reference for admins only; customers never see or fetch these offers.
// Admins read it; super admins can also edit it (canEdit).
const ProductExternalOffers = ({ productId, canEdit = false }) => {
  const [offers, setOffers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const loadOffers = useCallback(async () => {
    if (!productId) return;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await productApi.getAdminExternalOffers(productId);
      if (currentRequest === requestId.current) {
        setOffers(Array.isArray(response?.data?.data) ? response.data.data : []);
      }
    } catch (requestError) {
      if (currentRequest === requestId.current) {
        setError(getApiErrorMessage(requestError, "Unable to load comparison prices."));
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    const timer = window.setTimeout(loadOffers, 0);
    return () => {
      window.clearTimeout(timer);
      requestId.current += 1;
    };
  }, [loadOffers]);

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const editOffer = (offer) => {
    setEditingId(offer.id);
    setForm({
      storeName: offer.storeName || "",
      url: offer.url || "",
      price: offer.price ?? "",
      note: offer.note || "",
      active: Boolean(offer.active),
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, price: Number(form.price) };
      if (editingId) await productApi.updateExternalOffer(productId, editingId, payload);
      else await productApi.createExternalOffer(productId, payload);
      resetForm();
      await loadOffers();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to save comparison link."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (offer) => {
    if (!window.confirm(`Delete the ${offer.storeName} comparison link?`)) return;
    setSaving(true);
    setError("");
    try {
      await productApi.deleteExternalOffer(productId, offer.id);
      if (editingId === offer.id) resetForm();
      await loadOffers();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to delete comparison link."));
    } finally {
      setSaving(false);
    }
  };

  if (!canEdit && !loading && offers.length === 0 && !error) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="external-offers-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 id="external-offers-title" className="text-base font-bold text-slate-900">Other store prices (internal reference)</h2>
          <p className="mt-0.5 text-xs text-slate-500">Visible to admins only. Use it to check our price against other stores. Customers do not see this.</p>
        </div>
        {loading && <span className="text-xs text-slate-500">Loading...</span>}
      </div>

      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {offers.length > 0 && (
        <div className="divide-y divide-slate-200">
          {offers.map((offer) => (
            <div key={offer.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${offer.active ? "" : "bg-slate-50 opacity-70"}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{offer.storeName}</span>
                  {!offer.active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Hidden</span>}
                </div>
                <p className="text-sm font-semibold text-blue-700">{money(offer.price)}</p>
                {offer.note && <p className="text-xs text-slate-500">{offer.note}</p>}
              </div>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <>
                    <button type="button" onClick={() => editOffer(offer)} disabled={saving} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Edit</button>
                    <button type="button" onClick={() => remove(offer)} disabled={saving} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Delete</button>
                  </>
                )}
                <a href={offer.url} target="_blank" rel="noopener noreferrer nofollow" className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">View offer ↗</a>
              </div>
            </div>
          ))}
        </div>
      )}

      {canEdit && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">Website / store name
            <input name="storeName" value={form.storeName} onChange={updateField} required maxLength={100} placeholder="Amazon" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-700">Price (₹)
            <input name="price" type="number" value={form.price} onChange={updateField} required min="0" max="9999999999.99" step="0.01" placeholder="199.00" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Product link
            <input name="url" type="url" value={form.url} onChange={updateField} required maxLength={2048} placeholder="https://www.example.com/product" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Note (optional)
            <input name="note" value={form.note} onChange={updateField} maxLength={500} placeholder="Delivery or offer details" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input name="active" type="checkbox" checked={form.active} onChange={updateField} className="h-4 w-4 rounded border-slate-300" />
              Show this link to customers
            </label>
            <div className="flex gap-2">
              {editingId && <button type="button" onClick={resetForm} disabled={saving} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>}
              <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Update link" : "Add comparison link"}</button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
};

export default ProductExternalOffers;
