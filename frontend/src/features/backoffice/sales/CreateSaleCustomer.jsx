import { useState } from "react";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { save } from "../shared/api";
import { useAction } from "../shared/hooks";
import { Button, Feedback, Field, StateField } from "../shared/ui";

export default function CreateSaleCustomer({ onClose, onCreated }) {
  const [form, setForm] = useState({ firstName: "", lastName: "", customerType: "LOCAL", businessName: "", email: "", phone: "", address: "", stateCode: "", gstin: "", active: true });
  const action = useAction();
  const change = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  async function submit(event) {
    event.preventDefault();
    if (action.busy) return;
    const customer = await action.run(() => save("/backoffice/customers", form));
    if (customer) onCreated(customer);
  }
  return <AdminRightPanel isOpen title="Create customer" subtitle="Save a local-store customer and select them for this order." busy={action.busy} onClose={onClose}>
    <Feedback {...action} />
    <form onSubmit={submit}><fieldset disabled={action.busy} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" required maxLength={100} value={form.firstName} onChange={v => change("firstName", v)} />
        <Field label="Last name" maxLength={100} value={form.lastName} onChange={v => change("lastName", v)} />
        <Field label="Customer type" required value={form.customerType} onChange={v => change("customerType", v)} options={["LOCAL", "RESELLER", "SCHOOL", "COLLEGE"].map(value => ({ value, label: value }))} />
        <Field label="Business / institution name" maxLength={200} value={form.businessName} onChange={v => change("businessName", v)} />
        <Field label="Phone" required maxLength={30} value={form.phone} onChange={v => change("phone", v)} />
        <Field label="Email (optional)" type="email" value={form.email} onChange={v => change("email", v)} />
        <StateField required value={form.stateCode} onChange={v => change("stateCode", v)} />
        <Field label="GSTIN (optional)" maxLength={15} value={form.gstin} onChange={v => change("gstin", v.toUpperCase())} />
      </div>
      <Field label="Billing address" required multiline maxLength={1000} value={form.address} onChange={v => change("address", v)} />
      <div className="flex flex-wrap gap-2"><Button primary type="submit">Save &amp; select customer</Button><Button onClick={onClose}>Cancel</Button></div>
    </fieldset></form>
  </AdminRightPanel>;
}
