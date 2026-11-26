import { useMemo, useState } from "react";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { save } from "../shared/api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "../shared/ui";
import { useAction, useData } from "../shared/hooks";
import { buildCustomerAnalytics } from "../../admin/utils/customerAnalytics";
import CustomerAnalyticsPanel from "./CustomerAnalyticsPanel";

const empty = { firstName: "", lastName: "", customerType: "LOCAL", businessName: "", email: "", phone: "", address: "", stateCode: "", gstin: "", active: true };
export default function CustomersView() {
  const [search, setSearch] = useState("");
  const customers = useData("/backoffice/customers");
  const states = useData("/backoffice/states");
  const visibleCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers.data || [];
    return (customers.data || []).filter(customer => [customer.firstName, customer.lastName, customer.businessName, customer.email, customer.phone, customer.stateCode]
      .some(value => String(value || "").toLowerCase().includes(query)));
  }, [customers.data, search]);
  const [analyticsMonths, setAnalyticsMonths] = useState(12);
  const analyticsCustomers = useMemo(() => (customers.data || []).map(customer => ({
    ...customer,
    state: states.data?.[customer.stateCode] || customer.stateCode,
  })), [customers.data, states.data]);
  const analytics = useMemo(() => buildCustomerAnalytics(analyticsCustomers, analyticsMonths), [analyticsCustomers, analyticsMonths]);
  const [form, setForm] = useState(null);
  const action = useAction();
  const change = (key, value) => setForm(v => ({ ...v, [key]: value }));
  async function submit(e) {
    e.preventDefault();
    const result = await action.run(() => save(`/backoffice/customers${form.id ? `/${form.id}` : ""}`, form, form.id ? "put" : "post"));
    if (result) { setForm(null); customers.reload(); }
  }
  return <AdminConsoleLayout title="Customers" subtitle="Manage online and business customer records." activeNav="customers" searchValue={search} onSearchChange={setSearch} topActions={<Button primary onClick={() => setForm({ ...empty })}>Create customer</Button>}>
    <Feedback {...action} error={action.error || customers.error} />
    <CustomerAnalyticsPanel analytics={analytics} months={analyticsMonths} onMonthsChange={setAnalyticsMonths} loading={!customers.data&&!customers.error}/>
    <AdminRightPanel isOpen={!!form} title={form?.id ? "Edit customer" : "New customer"} subtitle="Manage local, reseller, school, and college customer records." busy={action.busy} onClose={() => setForm(null)}>
      <Feedback {...action} />
      {form && <form onSubmit={submit}><fieldset disabled={action.busy} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="First name" required maxLength={100} value={form.firstName} onChange={v => change("firstName", v)} />
        <Field label="Last name" maxLength={100} value={form.lastName} onChange={v => change("lastName", v)} />
        <Field label="Customer type" required value={form.customerType} onChange={v => change("customerType", v)} options={["LOCAL", "RESELLER", "SCHOOL", "COLLEGE"].map(value => ({ value, label: value }))} />
        <Field label="Business / institution name" maxLength={200} value={form.businessName} onChange={v => change("businessName", v)} />
        <Field label="Email" type="email" value={form.email} onChange={v => change("email", v)} />
        <Field label="Phone" required maxLength={30} value={form.phone} onChange={v => change("phone", v)} />
        <StateField required value={form.stateCode} onChange={v => change("stateCode", v)} />
        <Field label="GSTIN (optional)" maxLength={15} value={form.gstin} onChange={v => change("gstin", v.toUpperCase())} />
        <Field label="Billing address" multiline required maxLength={1000} value={form.address} onChange={v => change("address", v)} />
      </div><Check label="Active customer" checked={form.active} onChange={v => change("active", v)} />
      <div className="flex gap-2"><Button primary type="submit">Save customer</Button><Button onClick={() => setForm(null)}>Cancel</Button></div>
    </fieldset></form>}
    </AdminRightPanel>
    <Panel><Table headers={["Customer", "Type", "Contact", "State", "Status", "Action"]}>{visibleCustomers.map(c => <tr key={c.id}><td><strong>{c.businessName || `${c.firstName} ${c.lastName || ""}`}</strong><p className="text-xs text-slate-500">{c.address}</p></td><td>{c.customerType}</td><td>{c.phone}<br />{c.email}</td><td>{c.stateCode || "—"}</td><td>{c.active ? "Active" : "Inactive"}</td><td>{String(c.customerType).toUpperCase() === "ONLINE" ? <span className="text-xs text-slate-500">Managed by customer</span> : <Button onClick={() => setForm({ ...c })}>Edit</Button>}</td></tr>)}</Table>
      {!customers.data && !customers.error && <p>Loading customers…</p>}{customers.data&&visibleCustomers.length===0 && <p className="p-4 text-slate-500">No customers found.</p>}
    </Panel>
  </AdminConsoleLayout>;
}
