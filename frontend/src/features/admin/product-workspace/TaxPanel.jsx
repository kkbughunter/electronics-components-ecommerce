import { useState } from "react";
import { save } from "../../backoffice/shared/api";
import { money, useAction } from "../../backoffice/shared/hooks";
import { Button, Feedback, Panel } from "../../backoffice/shared/ui";
import { GST_RATES, UNITS, taxPreview, updatePayload, validHsn } from "./model";

const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

/** GST rate, HSN and billing unit with a live per-unit tax preview. */
export default function TaxPanel({ product, billing, onSaved }) {
  const initial = { gst: String(Number(product.gstPercentage ?? 0)), hsn: billing?.hsnCode || "", unit: billing?.baseUnit || "PCS" };
  const [form, setForm] = useState(initial);
  const action = useAction();
  const set = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  const gstChanged = Number(form.gst) !== Number(product.gstPercentage);
  const billingChanged = form.hsn.trim() !== (billing?.hsnCode || "") || form.unit.trim().toUpperCase() !== (billing?.baseUnit || "PCS");
  const hsnError = form.hsn.trim() && !validHsn(form.hsn) ? "Use 4, 6 or 8 digits." : "";
  const preview = taxPreview(product.price, form.gst);

  const submit = async (event) => {
    event.preventDefault();
    if (hsnError) return;
    const done = await action.run(async () => {
      if (billingChanged) await save(`/admin/products/${product.productId}/billing`, { hsnCode: form.hsn.trim() || null, baseUnit: form.unit.trim().toUpperCase() }, "put");
      if (gstChanged) await save(`/products/${product.productId}`, updatePayload(product, { gstPercentage: Number(form.gst) }), "put");
      return true;
    }, "Tax details saved.");
    if (done) onSaved({ product: gstChanged, billing: billingChanged });
  };

  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
    <Panel title="Tax & billing details" className="mb-0!">
      <form onSubmit={submit} className="space-y-5">
        <fieldset>
          <legend className="text-sm text-slate-600">GST rate (combined)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {GST_RATES.map((rate) => <button key={rate} type="button" aria-pressed={Number(form.gst) === Number(rate)} onClick={() => setForm((value) => ({ ...value, gst: rate }))}
              className={`min-w-14 rounded-lg border px-3 py-2 text-sm font-semibold transition ${Number(form.gst) === Number(rate) ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}>{rate}%</button>)}
            <label className="flex! items-center gap-2 whitespace-nowrap text-sm text-slate-600">Other
              <input type="number" min="0" max="100" step="0.01" value={form.gst} onChange={set("gst")} aria-label="GST rate %" className={`${input} mt-0! w-24`} required />
            </label>
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-slate-600">HSN code
            <input value={form.hsn} onChange={set("hsn")} inputMode="numeric" maxLength={8} placeholder="e.g. 8517" aria-invalid={Boolean(hsnError)} aria-describedby="hsn-help" className={input} />
            <span id="hsn-help" className={`mt-1 block text-xs ${hsnError ? "text-rose-600" : "text-slate-400"}`}>{hsnError || "Required on live tax invoices."}</span>
          </label>
          <label className="block text-sm text-slate-600">Billing unit
            <input value={form.unit} onChange={set("unit")} list="billing-units" maxLength={20} required className={`${input} uppercase`} />
            <datalist id="billing-units">{UNITS.map((unit) => <option key={unit} value={unit} />)}</datalist>
            <span className="mt-1 block text-xs text-slate-400">Shown in the bill&apos;s &ldquo;per&rdquo; column.</span>
          </label>
        </div>
        <Feedback error={action.error} message={action.message} />
        <div className="flex flex-wrap gap-3">
          <Button primary type="submit" disabled={action.busy || Boolean(hsnError) || (!gstChanged && !billingChanged)}>{action.busy ? "Saving…" : "Save tax details"}</Button>
          <Button disabled={action.busy || (!gstChanged && !billingChanged)} onClick={() => setForm(initial)}>Reset</Button>
        </div>
      </form>
    </Panel>
    <Panel title="Tax on one unit" className="mb-0!">
      <p className="mb-4 text-xs text-slate-500">At the selling price of {money(product.price)} (prices exclude GST).</p>
      <dl className="divide-y divide-slate-100 text-sm">
        {[["Taxable value", preview.taxable], [`CGST @ ${Number(form.gst) / 2}%`, preview.central], [`SGST @ ${Number(form.gst) / 2}%`, preview.state]].map(([label, value]) =>
          <div key={label} className="flex justify-between py-2"><dt className="text-slate-500">{label}</dt><dd className="font-medium text-slate-900">{money(value)}</dd></div>)}
        <div className="flex justify-between py-2"><dt className="text-slate-500">or IGST @ {Number(form.gst)}% <span className="text-xs">(other states)</span></dt><dd className="font-medium text-slate-900">{money(preview.gst)}</dd></div>
        <div className="flex justify-between py-2 text-base"><dt className="font-semibold text-slate-900">Customer pays</dt><dd className="font-bold text-slate-900">{money(preview.total)}</dd></div>
      </dl>
    </Panel>
  </div>;
}
