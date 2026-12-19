import { SHIPPING_METHODS } from "../utils/shippingMethod.js";

export default function ShippingMethodSelector({ selectedMethod, setSelectedMethod, disabled = false }) {
  return <fieldset disabled={disabled} className="my-4 space-y-2">
    <legend className="text-sm font-semibold text-slate-900">Choose shipping method</legend>
    <p className="text-xs text-slate-500">Delivery charge is the same for both options.</p>
    {SHIPPING_METHODS.map((option) => <label key={option.value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
      <input type="radio" name="shipping-method" value={option.value} checked={selectedMethod === option.value} onChange={() => setSelectedMethod(option.value)} />
      <span>{option.label}</span>
    </label>)}
  </fieldset>;
}
