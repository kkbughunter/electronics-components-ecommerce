import { useEffect, useState } from "react";
import couponApi from "../../../core/api/couponApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import { couponToForm, couponToPayload, emptyCouponForm } from "../utils/couponForm";

const dateTime = (value) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";

export default function AdminCouponsView() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = async () => {
    try { setCoupons((await couponApi.list())?.data?.data || []); }
    catch (err) { setError(getApiErrorMessage(err, "Unable to load coupons.")); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    let active = true;
    couponApi.list().then(response => { if (active) setCoupons(response?.data?.data || []); })
      .catch(err => { if (active) setError(getApiErrorMessage(err, "Unable to load coupons.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const change = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      if (editingId) await couponApi.update(editingId, couponToPayload(form));
      else await couponApi.create(couponToPayload(form));
      setMessage(editingId ? "Coupon updated." : "Coupon created."); setForm(null); setEditingId(null); await load();
    } catch (err) { setError(getApiErrorMessage(err, "Unable to save coupon.")); }
    finally { setSaving(false); }
  };
  const edit = (coupon) => { setEditingId(coupon.couponId); setForm(couponToForm(coupon)); setError(""); setMessage(""); };
  const toggle = async (coupon) => {
    setError("");
    try { await couponApi.update(coupon.couponId, couponToPayload({ ...couponToForm(coupon), enabled: !coupon.enabled })); await load(); }
    catch (err) { setError(getApiErrorMessage(err, "Unable to update coupon.")); }
  };
  const remove = async (coupon) => {
    if (!window.confirm(`Delete ${coupon.code}?`)) return;
    try { await couponApi.remove(coupon.couponId); await load(); }
    catch (err) { setError(getApiErrorMessage(err, "Unable to delete coupon.")); }
  };
  return <AdminConsoleLayout activeNav="coupons" title="Free delivery coupons" subtitle="Create controlled shipping offers with dates and usage limits."
    topActions={<button type="button" onClick={() => { setEditingId(null); setForm(emptyCouponForm()); }} className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white">Create coupon</button>}>
    {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    {message && <p role="status" className="mb-4 text-sm text-emerald-700">{message}</p>}
    {form && <form onSubmit={save} className="mb-5 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
      <h2 className="md:col-span-2 text-lg font-semibold">{editingId ? `Edit ${form.code}` : "New free delivery coupon"}</h2>
      <label className="text-sm">Code<input required pattern="[A-Za-z0-9-]{4,32}" disabled={!!editingId} value={form.code} onChange={e => change("code", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 uppercase" /></label>
      <label className="text-sm">Description<input value={form.description} onChange={e => change("description", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm">Starts<input required type="datetime-local" value={form.activeFrom} onChange={e => change("activeFrom", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm">Ends<input required type="datetime-local" value={form.activeUntil} onChange={e => change("activeUntil", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm">Minimum merchandise subtotal (₹)<input required min="0" step="0.01" type="number" value={form.minimumSubtotal} onChange={e => change("minimumSubtotal", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm">Global usage limit (optional)<input min="1" type="number" value={form.globalUsageLimit} onChange={e => change("globalUsageLimit", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm">Per-customer limit (optional)<input min="1" type="number" value={form.perCustomerUsageLimit} onChange={e => change("perCustomerUsageLimit", e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.enabled} onChange={e => change("enabled", e.target.checked)} /> Enabled</label>
      <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save coupon"}</button><button type="button" onClick={() => setForm(null)} className="h-10 rounded-lg border border-slate-300 px-4 text-sm">Cancel</button></div>
    </form>}
    {loading ? <p>Loading coupons...</p> : !coupons.length ? <p className="text-sm text-slate-500">No coupons created yet.</p> : <div className="grid gap-4 lg:grid-cols-2">{coupons.map(coupon => <section key={coupon.couponId} className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{coupon.code}</h2><p className="text-sm text-slate-500">{coupon.description || "Free delivery"}</p></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${coupon.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{coupon.enabled ? "Enabled" : "Disabled"}</span></div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm"><div><dt className="text-slate-500">Active</dt><dd>{dateTime(coupon.activeFrom)} – {dateTime(coupon.activeUntil)}</dd></div><div><dt className="text-slate-500">Minimum subtotal</dt><dd>₹{Number(coupon.minimumSubtotal).toFixed(2)}</dd></div><div><dt className="text-slate-500">Usage</dt><dd>{coupon.redeemedOrReservedCount}{coupon.globalUsageLimit ? ` / ${coupon.globalUsageLimit}` : " / unlimited"}</dd></div><div><dt className="text-slate-500">Per customer</dt><dd>{coupon.perCustomerUsageLimit || "Unlimited"}</dd></div></dl>
      <div className="mt-4 flex gap-2"><button onClick={() => edit(coupon)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Edit</button><button onClick={() => toggle(coupon)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">{coupon.enabled ? "Disable" : "Enable"}</button><button onClick={() => remove(coupon)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Delete</button></div>
    </section>)}</div>}
  </AdminConsoleLayout>;
}
