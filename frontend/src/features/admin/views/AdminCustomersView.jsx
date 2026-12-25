import { useEffect, useMemo, useState } from "react";
import customerApi from "../../../core/api/customerApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import AdminRightPanel from "../components/AdminRightPanel";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import NewUsersChart from "../components/NewUsersChart";

const formatName = (customer) => {
  const fullName = [customer?.firstName, customer?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
  return fullName || "-";
};

const formatDate = (value) => {
  if (!value) {
    return "-";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) {
    return "-";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMoney = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value || 0));

const EMPTY_FILTERS = {
  state: "ALL",
  minOrderValue: "",
  maxOrderValue: "",
  minOrderCount: "",
  maxOrderCount: "",
  emailType: "ALL",
  customerType: "ALL",
  lastLogin: "ALL",
};

const getEmailType = (email) => {
  const domain = String(email || "").split("@").at(-1)?.toLowerCase() || "";
  if (domain.endsWith(".edu")) return "STUDENT";
  if (domain === "gmail.com") return "PERSONAL";
  return domain ? "ORGANIZATION" : "UNKNOWN";
};

const lastLoginMatches = (value, filter) => {
  if (filter === "ALL") return true;
  if (filter === "NEVER") return !value;
  if (!value) return false;
  const days = Number(filter);
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed >= new Date(Date.now() - days * 86400000);
};

const formatAddressLine = (address) => {
  if (!address) {
    return "-";
  }
  const line = [
    address?.line1,
    address?.line2,
    address?.landmark,
    address?.city,
    address?.district,
    address?.state,
    address?.country,
    address?.postalCode,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
  return line || "-";
};

const getStatusBadgeClass = (isActive) =>
  isActive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700";

const AdminCustomersView = () => {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastQuery, setLastQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [chart, setChart] = useState({ months: [], total: 0 });
  const [isLoadingChart, setIsLoadingChart] = useState(true);
  const [chartError, setChartError] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Only the 12-month graph loads by default. Customer rows are fetched when the admin searches.
  const loadChart = async () => {
    setIsLoadingChart(true);
    setChartError("");
    try {
      const response = await customerApi.getNewUsersChart();
      const data = response?.data?.data || {};
      setChart({ months: data.months || [], total: data.total || 0 });
    } catch (err) {
      setChart({ months: [], total: 0 });
      setChartError(getApiErrorMessage(err, "Unable to load new users."));
    } finally {
      setIsLoadingChart(false);
    }
  };

  const runSearch = async (rawQuery) => {
    const query = String(rawQuery || "").trim();
    if (query.length < 2) {
      setError("Enter at least 2 characters to search by name, phone number or Gmail.");
      return;
    }
    setIsLoadingCustomers(true);
    setError("");
    try {
      const response = await customerApi.searchCustomers(query);
      const payload = Array.isArray(response?.data?.data) ? response.data.data : [];
      setResults(payload);
      setLastQuery(query);
      setHasSearched(true);
    } catch (err) {
      setResults([]);
      setLastQuery(query);
      setHasSearched(true);
      setError(getApiErrorMessage(err, "Unable to search customers."));
    } finally {
      setIsLoadingCustomers(false);
    }
  };

  const submitSearch = (event) => {
    event?.preventDefault();
    runSearch(searchInput);
  };

  const loadCustomerDetails = async (customerId) => {
    if (!customerId) {
      setSelectedCustomer(null);
      return;
    }
    setIsLoadingDetails(true);
    setError("");
    try {
      const response = await customerApi.getCustomerById(customerId);
      setSelectedCustomer(response?.data?.data || null);
    } catch (err) {
      setSelectedCustomer(null);
      setError(getApiErrorMessage(err, "Unable to load customer details."));
    } finally {
      setIsLoadingDetails(false);
    }
  };

  useEffect(() => {
    loadChart();
  }, []);

  useEffect(() => {
    loadCustomerDetails(selectedCustomerId);
  }, [selectedCustomerId]);

  const filteredCustomers = useMemo(() => {
    return results.filter((customer) => {
      const emailPart = String(customer?.email || "").toLowerCase();
      const stateMatch = filters.state === "ALL" || String(customer?.state || "").toLowerCase() === filters.state.toLowerCase();
      const value = Number(customer?.totalOrderValue || 0);
      const count = Number(customer?.orderCount || 0);
      const minValueMatch = filters.minOrderValue === "" || value >= Number(filters.minOrderValue);
      const maxValueMatch = filters.maxOrderValue === "" || value <= Number(filters.maxOrderValue);
      const minCountMatch = filters.minOrderCount === "" || count >= Number(filters.minOrderCount);
      const maxCountMatch = filters.maxOrderCount === "" || count <= Number(filters.maxOrderCount);
      const emailTypeMatch = filters.emailType === "ALL" || getEmailType(emailPart) === filters.emailType;
      const customerTypeMatch = filters.customerType === "ALL" || String(customer?.customerType || "ONLINE").toUpperCase() === filters.customerType;
      const lastLoginMatch = lastLoginMatches(customer?.lastLoginAt, filters.lastLogin);
      return stateMatch && minValueMatch && maxValueMatch && minCountMatch && maxCountMatch && emailTypeMatch && customerTypeMatch && lastLoginMatch;
    });
  }, [results, filters]);

  const customerStates = useMemo(() => [...new Set(results.map(customer => String(customer?.state || "").trim()).filter(Boolean))].sort(), [results]);
  const customerTypes = useMemo(() => [...new Set(results.map(customer => String(customer?.customerType || "ONLINE").toUpperCase()))].sort(), [results]);

  const applyFilters = () => {
    setFilters({ ...draftFilters });
    setIsFilterOpen(false);
  };

  const clearFilters = () => {
    setDraftFilters({ ...EMPTY_FILTERS });
    setFilters({ ...EMPTY_FILTERS });
  };

  const selectedCustomerSummary = useMemo(
    () =>
      results.find(
        (customer) => customer.customerId === selectedCustomerId,
      ) || null,
    [results, selectedCustomerId],
  );

  const toggleCustomerStatus = async () => {
    if (!selectedCustomerId || !selectedCustomer) {
      return;
    }
    setIsUpdatingStatus(true);
    setError("");
    setSuccess("");
    try {
      const response = selectedCustomer.isActive
        ? await customerApi.deactivateCustomer(selectedCustomerId)
        : await customerApi.activateCustomer(selectedCustomerId);
      setSelectedCustomer(response?.data?.data || null);
      setSuccess(
        selectedCustomer.isActive
          ? "Customer deactivated successfully."
          : "Customer activated successfully.",
      );
      if (lastQuery) await runSearch(lastQuery);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update customer status."));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <AdminConsoleLayout
      activeNav="customers"
      title="Customers"
      subtitle="Review customer value, activity, and account details."
      topActions={
        <div className="relative flex gap-2">
          <button type="button" onClick={() => lastQuery && runSearch(lastQuery)} disabled={!lastQuery || isLoadingCustomers} className="h-10 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] disabled:cursor-not-allowed disabled:opacity-50">Refresh</button>
          <button type="button" onClick={() => { setDraftFilters({ ...filters }); setIsFilterOpen(open => !open); }} aria-expanded={isFilterOpen} aria-label="Open customer filters" className="flex h-10 items-center gap-2 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current"><path d="M3 5h18v2l-7 7v5l-4 2v-7L3 7V5z" /></svg>
            Filter
          </button>
          {isFilterOpen ? <div className="absolute right-0 top-12 z-50 w-[min(92vw,520px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900">Filter customers</h3><button type="button" aria-label="Close filters" onClick={() => setIsFilterOpen(false)} className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100">Close</button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-semibold text-slate-600">State<select value={draftFilters.state} onChange={event => setDraftFilters(value => ({ ...value, state: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"><option value="ALL">All states</option>{customerStates.map(state => <option key={state} value={state}>{state}</option>)}</select></label>
              <label className="space-y-1 text-xs font-semibold text-slate-600">Email group<select value={draftFilters.emailType} onChange={event => setDraftFilters(value => ({ ...value, emailType: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"><option value="ALL">All email groups</option><option value="ORGANIZATION">Organization (own domain)</option><option value="STUDENT">Student (.edu)</option><option value="PERSONAL">Personal (Gmail)</option><option value="UNKNOWN">No email</option></select></label>
              <label className="space-y-1 text-xs font-semibold text-slate-600">Customer type<select value={draftFilters.customerType} onChange={event => setDraftFilters(value => ({ ...value, customerType: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"><option value="ALL">All customer types</option>{customerTypes.map(type => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></label>
              <label className="space-y-1 text-xs font-semibold text-slate-600">Last login<select value={draftFilters.lastLogin} onChange={event => setDraftFilters(value => ({ ...value, lastLogin: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"><option value="ALL">Any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="NEVER">Never logged in</option></select></label>
              <div className="space-y-1 text-xs font-semibold text-slate-600"><span>Order value (INR)</span><div className="flex gap-2"><input type="number" min="0" value={draftFilters.minOrderValue} onChange={event => setDraftFilters(value => ({ ...value, minOrderValue: event.target.value }))} placeholder="Min" className="h-10 min-w-0 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal" /><input type="number" min="0" value={draftFilters.maxOrderValue} onChange={event => setDraftFilters(value => ({ ...value, maxOrderValue: event.target.value }))} placeholder="Max" className="h-10 min-w-0 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal" /></div></div>
              <div className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-2"><span>Order count</span><div className="grid grid-cols-2 gap-2"><input type="number" min="0" value={draftFilters.minOrderCount} onChange={event => setDraftFilters(value => ({ ...value, minOrderCount: event.target.value }))} placeholder="Minimum" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal" /><input type="number" min="0" value={draftFilters.maxOrderCount} onChange={event => setDraftFilters(value => ({ ...value, maxOrderCount: event.target.value }))} placeholder="Maximum" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal" /></div></div>
            </div>
            <div className="mt-4 flex justify-between border-t border-slate-100 pt-3"><button type="button" onClick={clearFilters} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Clear filters</button><button type="button" onClick={applyFilters} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700">Apply filters</button></div>
          </div> : null}
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        ) : null}

        <section className="space-y-4">
          {!hasSearched ? (
            <NewUsersChart months={chart.months} total={chart.total} loading={isLoadingChart} error={chartError} />
          ) : null}

          <form onSubmit={submitSearch} role="search" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4">
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by customer name, phone number or Gmail"
              aria-label="Search customers"
              className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-800 outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-100"
            />
            <button
              type="submit"
              disabled={isLoadingCustomers || searchInput.trim().length < 2}
              className="h-10 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoadingCustomers ? "Searching..." : "Search"}
            </button>
          </form>

          {hasSearched ? (
          <article className="rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#111827]">
                Search results
              </h2>
              <p className="text-xs text-[#94a3b8]">
                {results.length} match{results.length === 1 ? "" : "es"} for "{lastQuery}"{results.length >= 50 ? " (first 50 shown, refine your search)" : ""}
              </p>
            </div>

            {isLoadingCustomers ? (
              <p className="text-sm text-[#64748b]">Searching customers...</p>
            ) : filteredCustomers.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-[1000px] w-full border-collapse text-left">
                  <thead><tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><th className="px-3 py-3">Customer</th><th className="px-3 py-3">State</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Orders</th><th className="px-3 py-3">Total order value</th><th className="px-3 py-3">Last login</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Action</th></tr></thead>
                  <tbody>{filteredCustomers.map((customer) => (
                    <tr key={customer.customerId} className="border-t border-slate-100 text-sm text-slate-700 hover:bg-slate-50">
                      <td className="px-3 py-3"><p className="font-semibold text-slate-900">{formatName(customer)}</p><p className="mt-0.5 text-xs text-slate-500">{customer?.email || "-"}</p><p className="text-[11px] text-slate-400">ID #{customer.customerId} · Joined {formatDate(customer?.createdAt)}</p></td>
                      <td className="px-3 py-3">{customer?.state || "-"}</td>
                      <td className="px-3 py-3">{String(customer?.customerType || "ONLINE").replaceAll("_", " ")}</td>
                      <td className="px-3 py-3 font-semibold">{Number(customer?.orderCount || 0)}</td>
                      <td className="px-3 py-3 font-semibold">{formatMoney(customer?.totalOrderValue)}</td>
                      <td className="px-3 py-3 text-xs">{customer?.lastLoginAt ? formatDateTime(customer.lastLoginAt) : "Never"}</td>
                      <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getStatusBadgeClass(customer?.isActive)}`}>{customer?.isActive ? "ACTIVE" : "INACTIVE"}</span></td>
                      <td className="px-3 py-3"><button type="button" onClick={() => { setSelectedCustomerId(customer.customerId); setIsDetailsOpen(true); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">View</button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#64748b]">No customers match this search.</p>
            )}
          </article>
          ) : null}
        </section>
      </div>
      <AdminRightPanel
        isOpen={isDetailsOpen}
        title="Customer details"
        subtitle={selectedCustomerSummary?.email || ""}
        busy={isUpdatingStatus}
        onClose={() => setIsDetailsOpen(false)}
      >
        {error && (
          <p role="alert" className="admin-feedback is-error">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="admin-feedback is-success">
            {success}
          </p>
        )}
        <article className="rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4">
          {!selectedCustomerId ? (
            <p className="text-sm text-[#64748b]">
              Select a customer to view details.
            </p>
          ) : isLoadingDetails ? (
            <p className="text-sm text-[#64748b]">
              Loading customer details...
            </p>
          ) : selectedCustomer ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-[#e8ecf2] bg-[#f8fafc] p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#111827]">
                      {formatName(selectedCustomer)}
                    </h3>
                    <p className="text-xs text-[#64748b]">
                      {selectedCustomerSummary?.email || "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(selectedCustomer?.isActive)}`}
                    >
                      {selectedCustomer?.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                    <button
                      type="button"
                      onClick={toggleCustomerStatus}
                      disabled={isUpdatingStatus}
                      className={`h-9 rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-60 ${
                        selectedCustomer?.isActive
                          ? "bg-rose-600"
                          : "bg-emerald-600"
                      }`}
                    >
                      {isUpdatingStatus
                        ? "Updating..."
                        : selectedCustomer?.isActive
                          ? "Deactivate Customer"
                          : "Activate Customer"}
                    </button>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-2 gap-2">
                <article className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total order value</p><p className="mt-1 text-base font-bold text-slate-900">{formatMoney(selectedCustomerSummary?.totalOrderValue)}</p></article>
                <article className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Order count</p><p className="mt-1 text-base font-bold text-slate-900">{selectedCustomerSummary?.orderCount || 0}</p></article>
                <article className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Last login</p><p className="mt-1 text-sm font-semibold text-slate-900">{selectedCustomerSummary?.lastLoginAt ? formatDateTime(selectedCustomerSummary.lastLoginAt) : "Never"}</p></article>
                <article className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Customer type · State</p><p className="mt-1 text-sm font-semibold text-slate-900">{String(selectedCustomerSummary?.customerType || "ONLINE").replaceAll("_", " ")} · {selectedCustomerSummary?.state || "-"}</p></article>
              </section>

              <section className="grid gap-3 md:grid-cols-2">
                <article className="rounded-xl border border-[#e8ecf2] bg-[#fbfcfd] p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                    Profile
                  </p>
                  <p className="mt-1 text-sm text-[#334155]">
                    Customer ID: {selectedCustomer.customerId}
                  </p>
                  <p className="text-sm text-[#334155]">
                    User ID: {selectedCustomer.userId}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Gender: {selectedCustomer.gender || "-"}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Date Of Birth: {formatDate(selectedCustomer.dateOfBirth)}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Created: {formatDateTime(selectedCustomer.createdAt)}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Updated: {formatDateTime(selectedCustomer.updatedAt)}
                  </p>
                </article>

                <article className="rounded-xl border border-[#e8ecf2] bg-[#fbfcfd] p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                    Contact
                  </p>
                  <p className="mt-1 text-sm text-[#334155]">
                    Email: {selectedCustomerSummary?.email || "-"}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Billing Phone:{" "}
                    {selectedCustomer?.billingAddress?.phoneNumber || "-"}
                  </p>
                  <p className="text-sm text-[#334155]">
                    Shipping Phone:{" "}
                    {selectedCustomer?.shippingAddress?.phoneNumber || "-"}
                  </p>
                </article>
              </section>

              <section className="grid gap-3 lg:grid-cols-2">
                <article className="rounded-xl border border-[#e8ecf2] bg-[#fbfcfd] p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                    Billing Address
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#111827]">
                    {selectedCustomer?.billingAddress?.fullName || "-"}
                  </p>
                  <p className="text-xs text-[#64748b]">
                    Phone:{" "}
                    {selectedCustomer?.billingAddress?.phoneNumber || "-"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748b]">
                    {formatAddressLine(selectedCustomer?.billingAddress)}
                  </p>
                </article>

                <article className="rounded-xl border border-[#e8ecf2] bg-[#fbfcfd] p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                    Shipping Address
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#111827]">
                    {selectedCustomer?.shippingAddress?.fullName || "-"}
                  </p>
                  <p className="text-xs text-[#64748b]">
                    Phone:{" "}
                    {selectedCustomer?.shippingAddress?.phoneNumber || "-"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748b]">
                    {formatAddressLine(selectedCustomer?.shippingAddress)}
                  </p>
                </article>
              </section>
            </div>
          ) : (
            <p className="text-sm text-[#64748b]">
              Customer details are unavailable.
            </p>
          )}
        </article>
      </AdminRightPanel>
    </AdminConsoleLayout>
  );
};

export default AdminCustomersView;
