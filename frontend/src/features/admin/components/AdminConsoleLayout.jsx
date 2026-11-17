import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearAuthSession, getAuthMeta } from "../../../core/auth/session";
import AppFooter from "../../../layouts/AppFooter";

const NAV_GROUPS = [
  {
    key: "backoffice", label: "Backoffice",
    items: [
      ["manualSale", "Create sale", "sales/new"],
      ["businessCustomers", "Business customers", "business-customers"],
      ["vendors", "Vendors", "vendors"],
      ["vendorItems", "Vendor items", "vendor-items"],
      ["purchases", "Purchase orders", "purchases"],
      ["company", "Company details", "company"],
      ["priceChanges", "Price changes", "price-changes"],
    ].map(([key, label, path]) => ({ key, label, path: `/superadmin/${path}`, icon: "M4 4h16v3H4V4zm0 6h16v10H4V10zm3 3v2h10v-2H7z" })),
  },
  {
    key: "overview",
    label: "Overview",
    items: [
      {
        key: "dashboard",
        label: "Dashboard",
        path: "/superadmin",
        icon: "M3 13h8V3H3v10zm10 8h8V3h-8v18zm-10 0h8v-6H3v6z",
      },
    ],
  },
  {
    key: "catalog",
    label: "Catalog",
    items: [
      {
        key: "products",
        label: "Products",
        path: "/superadmin/products",
        icon: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z",
      },
      {
        key: "categories",
        label: "Categories",
        path: "/superadmin/categories",
        icon: "M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z",
      },
    ],
  },
  {
    key: "marketing",
    label: "Marketing",
    items: [
      {
        key: "sliders",
        label: "Sliders",
        path: "/superadmin/sliders",
        icon: "M3 5h18v4H3V5zm0 5h18v4H3v-4zm0 5h18v4H3v-4z",
      },
      {
        key: "mainBanners",
        label: "Main Banners",
        path: "/superadmin/main-banners",
        icon: "M3 5h18v14H3V5zm2 2v10h14V7H5zm2 2h5v2H7V9zm0 3h8v2H7v-2z",
      },
    ],
  },
  {
    key: "operations",
    label: "Operations",
    items: [
      {
        key: "paymentGateways",
        label: "Payment Gateways",
        path: "/superadmin/payment-gateways",
        icon: "M3 6h18v12H3V6zm2 3v6h14V9H5zm2 1h5v1H7v-1z",
      },
      {
        key: "orders",
        label: "Orders",
        path: "/superadmin/orders",
        icon: "M4 4h16v3H4V4zm0 6h16v10H4V10zm3 3v2h10v-2H7z",
      },
      {
        key: "payments",
        label: "Payments",
        path: "/superadmin/payments",
        icon: "M3 6h18v12H3V6zm2 3v6h14V9H5zm2 1h5v1H7v-1z",
      },
      {
        key: "invoices",
        label: "Invoices",
        path: "/superadmin/invoices",
        icon: "M6 2h12v20l-3-2-3 2-3-2-3 2V2zm2 4v2h8V6H8zm0 4v2h8v-2H8z",
      },
      {
        key: "reports",
        label: "Reports",
        path: "/superadmin/reports",
        icon: "M5 3h14v18H5V3zm3 12h2v3H8v-3zm3-5h2v8h-2v-8zm3-4h2v12h-2V6z",
      },
      {
        key: "customers",
        label: "Customers",
        path: "/superadmin/customers",
        icon: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zM8 11c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.96 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
      },
    ],
  },
];
const FLAT_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
const DEFAULT_EXPANDED_GROUPS = {
  overview: true,
  backoffice: true,
  catalog: true,
  marketing: true,
  operations: true,
};

const filterNavGroupsByRole = (roles) => {
  if (roles?.includes("SUPER_ADMIN")) return NAV_GROUPS;
  if (!roles?.includes("ADMIN")) return [];
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => ["orders", "manualSale", "businessCustomers"].includes(item.key)).map((item) => ({ ...item, path: item.path.replace("/superadmin", "/admin") })),
  })).filter((group) => group.items.length);
};

const Icon = ({ path }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
    <path d={path} />
  </svg>
);

const AdminConsoleLayout = ({
  activeNav = "dashboard",
  title,
  subtitle,
  searchValue = "",
  onSearchChange = null,
  searchPlaceholder = "Search...",
  topActions = null,
  children,
}) => {
  const navigate = useNavigate();
  const authMeta = getAuthMeta();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("admin_sidebar_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [expandedGroups, setExpandedGroups] = useState(DEFAULT_EXPANDED_GROUPS);
  const [notification, setNotification] = useState(null);
  const navGroups = useMemo(
    () => filterNavGroupsByRole(authMeta?.roles),
    [authMeta?.roles],
  );
  const flatNavItems = useMemo(
    () => navGroups.flatMap((group) => group.items),
    [navGroups],
  );

  const activeItem = useMemo(
    () =>
      flatNavItems.find((item) => item.key === activeNav) ||
      flatNavItems[0] ||
      FLAT_NAV_ITEMS[0],
    [activeNav, flatNavItems],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        "admin_sidebar_collapsed",
        isSidebarCollapsed ? "1" : "0",
      );
    } catch {
      // ignore localStorage issues
    }
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const showNotification = (event) => setNotification(event.detail);
    window.addEventListener("admin-notification", showNotification);
    return () => window.removeEventListener("admin-notification", showNotification);
  }, []);

  useEffect(() => {
    if (!notification) return undefined;
    const timer = window.setTimeout(() => setNotification(null), 10000);
    return () => window.clearTimeout(timer);
  }, [notification]);

  const handleLogout = () => {
    clearAuthSession();
    navigate("/login", { replace: true });
  };

  const handleNavigate = (path) => {
    if (!path) {
      return;
    }
    navigate(path);
  };

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  return (
    <main className="admin-console h-screen overflow-hidden">
      {notification ? (
        <div className={`fixed left-1/2 top-5 z-[100] -translate-x-1/2 rounded-xl px-5 py-3 text-sm font-semibold shadow-xl ${notification.type === "error" ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"}`} role="status">
          {notification.message}
        </div>
      ) : null}
      <div className="w-full">
        <div className="bg-white">
          <div
            className={`admin-shell ${isSidebarCollapsed ? "is-collapsed" : ""}`}
          >
            <aside
              className={`admin-sidebar ${isSidebarCollapsed ? "lg:px-2" : ""}`}
            >
              <div
                className={`mb-6 flex items-center ${isSidebarCollapsed ? "justify-center" : "gap-2"}`}
              >
                <div className="h-8 w-8 rounded-lg bg-blue-600" />
                {!isSidebarCollapsed ? (
                  <div>
                    <p className="text-base font-semibold text-[#0f172a]">
                      Villpo
                    </p>
                    <p className="text-[11px] text-[#667085]">
                      {authMeta?.roles?.includes("SUPER_ADMIN")
                        ? "Super Admin Console"
                        : "Admin Console"}
                    </p>
                  </div>
                ) : null}
              </div>

              <nav className="space-y-3">
                {isSidebarCollapsed ? (
                  <section className="space-y-1.5">
                    {flatNavItems.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        aria-current={
                          activeItem.key === item.key ? "page" : undefined
                        }
                        aria-label={item.label}
                        onClick={() => handleNavigate(item.path)}
                        title={item.label}
                        className={`flex w-full items-center justify-center rounded-xl px-3 py-2 text-left text-sm transition ${
                          activeItem.key === item.key
                            ? "bg-white text-[#111827] shadow-[0_8px_22px_rgba(15,23,42,0.09)]"
                            : "text-[#4b5563] hover:bg-white/75"
                        }`}
                      >
                        <Icon path={item.icon} />
                      </button>
                    ))}
                  </section>
                ) : (
                  navGroups.map((group) => {
                    const isExpanded = Boolean(expandedGroups[group.key]);
                    return (
                      <section key={group.key} className="space-y-1.5">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleGroup(group.key)}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9ca3af] hover:bg-white/60"
                        >
                          <span>{group.label}</span>
                          <span className="text-[11px] text-[#94a3b8]">
                            {isExpanded ? "-" : "+"}
                          </span>
                        </button>
                        {isExpanded ? (
                          <div className="space-y-1.5">
                            {group.items.map((item) => (
                              <button
                                key={item.key}
                                type="button"
                                aria-current={
                                  activeItem.key === item.key
                                    ? "page"
                                    : undefined
                                }
                                aria-label={item.label}
                                onClick={() => handleNavigate(item.path)}
                                title={`${group.label}: ${item.label}`}
                                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                                  activeItem.key === item.key
                                    ? "bg-white text-[#111827] shadow-[0_8px_22px_rgba(15,23,42,0.09)]"
                                    : "text-[#4b5563] hover:bg-white/75"
                                }`}
                              >
                                <span className="flex items-center gap-2.5">
                                  <Icon path={item.icon} />
                                  {item.label}
                                </span>
                                <span className="text-xs text-[#9ca3af]">
                                  +
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </section>
                    );
                  })
                )}
              </nav>

              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                  title={isSidebarCollapsed ? "Expand menu" : "Collapse menu"}
                  className="h-9 w-full rounded-lg border border-[#d5dae3] bg-white text-xs font-semibold text-[#475569] hover:bg-[#f8fafc]"
                >
                  {isSidebarCollapsed ? ">>" : "<< Minimize"}
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-[#e3e6ec] bg-white p-3">
                {!isSidebarCollapsed ? (
                  <>
                    <p className="text-[11px] uppercase tracking-[0.09em] text-[#94a3b8]">
                      Signed In
                    </p>
                    <p
                      className="mt-1 truncate text-sm font-medium text-[#1f2937]"
                      title={authMeta?.email || "-"}
                    >
                      {authMeta?.email || "-"}
                    </p>
                  </>
                ) : (
                  <p
                    className="truncate text-center text-xs font-medium text-[#1f2937]"
                    title={authMeta?.email || "-"}
                  >
                    {authMeta?.email?.slice(0, 2)?.toUpperCase() || "AD"}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 h-9 w-full rounded-lg border border-[#e5e7eb] bg-[#f8fafc] text-xs font-semibold text-[#475569] hover:bg-white"
                >
                  {isSidebarCollapsed ? "Out" : "Logout"}
                </button>
              </div>
            </aside>

            <section className="admin-workspace">
              <div className="admin-mobile-nav">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111827]">
                      {title}
                    </p>
                    <p className="truncate text-[11px] text-[#64748b]">
                      {authMeta?.email || "-"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="h-8 shrink-0 rounded-lg border border-[#e5e7eb] bg-white px-3 text-xs font-semibold text-[#475569]"
                  >
                    Logout
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {flatNavItems.map((item) => (
                    <button
                      key={`mobile-${item.key}`}
                      type="button"
                      aria-current={
                        activeItem.key === item.key ? "page" : undefined
                      }
                      aria-label={item.label}
                      onClick={() => handleNavigate(item.path)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        activeItem.key === item.key
                          ? "border-[#111827] bg-[#111827] text-white"
                          : "border-[#d8dde6] bg-white text-[#334155]"
                      }`}
                    >
                      <Icon path={item.icon} />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <header className="admin-page-header">
                <div className="min-w-0">
                  <h1 className="text-lg font-semibold tracking-tight text-[#111827] sm:text-[22px]">
                    {title}
                  </h1>
                  {subtitle ? (
                    <p className="text-[12px] text-[#6b7280]">{subtitle}</p>
                  ) : null}
                </div>

                <div className="admin-header-actions">
                  {onSearchChange ? (
                    <div className="admin-search">
                      <input
                        type="text"
                        value={searchValue}
                        onChange={(event) => onSearchChange(event.target.value)}
                        placeholder={searchPlaceholder}
                        aria-label={searchPlaceholder}
                        className="h-10 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                      />
                    </div>
                  ) : null}
                  {topActions ? (
                    <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
                      {topActions}
                    </div>
                  ) : null}
                </div>
              </header>

              <div className="admin-content">
              {children}
              <AppFooter />
            </div>
            </section>
          </div>
        </div>
      </div>
      </main>
  );
};

export default AdminConsoleLayout;
