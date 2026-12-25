import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearAuthSession, getAuthMeta } from "../../../core/auth/session";
import AppFooter from "../../../layouts/AppFooter";

const SETUP_ITEMS = [
  { key: "purchaseCostPolicy", label: "Purchase-cost policy", path: "/superadmin/company#purchase-cost-policy" },
  { key: "businessIdentity", label: "Business identity", path: "/superadmin/company#business-identity" },
  { key: "taxInvoicing", label: "Tax & invoicing", path: "/superadmin/company#tax-invoicing" },
  { key: "deliveryCharges", label: "Delivery charges", path: "/superadmin/company#delivery-charges" },
];
const NAV_GROUPS = [
  {
    key: "dashboard",
    items: [{ key: "dashboard", label: "Dashboard", path: "/superadmin", icon: "M3 13h8V3H3v10zm10 8h8V3h-8v18zm-10 0h8v-6H3v6z" }],
  },
  {
    key: "backoffice", label: "Backoffice",
    items: [
      ["manualSale", "Offline sales", "sales/new"],
      ["customers", "Customers", "customers"],
      ["vendors", "Vendors", "vendors"],
      ["vendorItems", "Vendor items", "vendor-items"],
      ["purchases", "Purchase order", "purchases"],
      ["finance", "Finance", "finance"],
      ["overallReport", "Overall Report", "overall-report"],
      ["orderProfit", "Order Profit", "order-profit"],
      ["priceChanges", "Price changes", "price-changes"],
      ["setup", "Setup", "company"],
    ].map(([key, label, path]) => ({ key, label, path: `/superadmin/${path}`, icon: "M4 4h16v3H4V4zm0 6h16v10H4V10zm3 3v2h10v-2H7z", ...(key === "setup" ? { children: SETUP_ITEMS } : {}) })),
  },
  {
    key: "catalog",
    label: "Catalog",
    items: [
      {
        key: "products",
        label: "Product",
        path: "/superadmin/products",
        icon: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z",
      },
      {
        key: "categories",
        label: "Category",
        path: "/superadmin/categories",
        icon: "M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z",
      },
    ],
  },
  {
    key: "storefront",
    label: "Storefront",
    items: [
      { key: "innovation", label: "Innovation", path: "/superadmin/innovation", icon: "M12 2a7 7 0 0 0-4 13v4h8v-4a7 7 0 0 0-4-13zm-3 19h6v2H9z" },
      { key: "ourProducts", label: "Our Products", path: "/superadmin/our-products", icon: "M12 2 3 7v10l9 5 9-5V7l-9-5zm0 2.3 6.5 3.6L12 11.5 5.5 7.9 12 4.3zM5 9.6l6 3.3v6.6l-6-3.3V9.6zm8 9.9v-6.6l6-3.3v6.6l-6 3.3z" },
      {
        key: "sliders",
        label: "Sliders",
        path: "/superadmin/sliders",
        icon: "M4 5h16v12H4V5zm3 3v6l4-3 3 2 3-3v4H7V8zm2 11h6v2H9v-2z",
      },
      {
        key: "mainBanners",
        label: "Main Banners",
        path: "/superadmin/main-banners",
        icon: "M3 4h18v15H3V4zm2 2v8l4-4 3 3 3-4 4 5V6H5zm4 11h6v2H9v-2z",
      },
      {
        key: "siteTheme",
        label: "Seasonal theme",
        path: "/superadmin/site-theme",
        icon: "M11 2h2v20h-2zM2.84 7.87l1-1.74 17.32 10-1 1.74zM3.84 17.87l-1-1.74 17.32-10 1 1.74z",
      },
    ],
  },
  {
    key: "operations",
    label: "Operations",
    items: [
      {
        key: "orders",
        label: "Orders",
        path: "/superadmin/orders",
        icon: "M4 4h16v3H4V4zm0 6h16v10H4V10zm3 3v2h10v-2H7z",
      },
      {
        key: "coupons",
        label: "Coupons",
        path: "/superadmin/coupons",
        icon: "M4 7a3 3 0 0 0 3-3h13v5a3 3 0 0 0 0 6v5H7a3 3 0 0 0-3-3V7zm7-1v12m4-12v12",
      },
      {
        key: "paymentGateways",
        label: "Payment Policy",
        path: "/superadmin/payment-gateways",
        icon: "M3 5h18v14H3V5zm2 3h14V7H5v1zm0 3v6h14v-6H5zm2 3h5v2H7v-2z",
      },
      {
        key: "reports",
        label: "Report",
        path: "/superadmin/reports",
        icon: "M5 3h14v18H5V3zm3 12h2v3H8v-3zm3-5h2v8h-2v-8zm3-4h2v12h-2V6z",
      },
      {
        key: "eliteShopper",
        label: "Elite Shopper",
        path: "/superadmin/elite-shopper",
        icon: "M12 2l3 6 6 .9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 8.9 9 8l3-6z",
      },
    ],
  },
];
const FLAT_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items.flatMap((item) => item.key === "setup" ? [item, ...SETUP_ITEMS] : [item]));
const DEFAULT_EXPANDED_GROUPS = {
  dashboard: true,
  backoffice: false,
  catalog: true,
  storefront: true,
  operations: true,
  setup: false,
};
const MOBILE_QUERY = "(max-width: 1023px)";
const MENU_ICON = "M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z";
const STORE_ICON = "M4 4h16l1 5a3 3 0 0 1-2 2.83V20H5v-8.17A3 3 0 0 1 3 9l1-5zm3 9v5h10v-5H7z";
// Most-used pages for the bottom tab bar on phones and tablets, by role.
const TAB_KEYS = {
  SUPER_ADMIN: ["dashboard", "orders", "products", "customers"],
  ADMIN: ["orders", "manualSale", "customers"],
};
const TAB_LABELS = { manualSale: "Sales", dashboard: "Home" };

const filterNavGroupsByRole = (roles) => {
  // Super admins reach offline sales from the Sales tab on the dashboard and direct links; ADMIN keeps it in the menu.
  if (roles?.includes("SUPER_ADMIN")) return NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => item.key !== "manualSale") }));
  if (!roles?.includes("ADMIN")) return [];
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => ["orders", "manualSale", "customers"].includes(item.key)).map((item) => ({ ...item, path: item.path.replace("/superadmin", "/admin") })),
  })).filter((group) => group.items.length);
};

const subscribeMobile = (onChange) => {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useIsMobile = () => useSyncExternalStore(subscribeMobile, () => window.matchMedia(MOBILE_QUERY).matches, () => false);

const Icon = ({ path, className = "h-4 w-4 fill-current" }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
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
  const isMobile = useIsMobile();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("admin_sidebar_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const [notification, setNotification] = useState(null);
  const rolesKey = (authMeta?.roles || []).join(",");
  const isSuperAdmin = rolesKey.split(",").includes("SUPER_ADMIN");
  const roleLabel = isSuperAdmin ? "Super admin" : "Admin";
  const navGroups = filterNavGroupsByRole(rolesKey.split(","));
  const flatNavItems = navGroups.flatMap((group) => group.items);
  const activeItem =
    flatNavItems.find((item) => item.key === activeNav) ||
    flatNavItems[0] ||
    FLAT_NAV_ITEMS[0];
  // Open the group holding the current page so it is visible in the menu.
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const owner = NAV_GROUPS.find((group) => group.items.some((item) => item.key === activeNav || item.children?.some((child) => child.key === activeNav)));
    return owner ? { ...DEFAULT_EXPANDED_GROUPS, [owner.key]: true } : DEFAULT_EXPANDED_GROUPS;
  });
  const tabItems = TAB_KEYS[isSuperAdmin ? "SUPER_ADMIN" : "ADMIN"]
    .map((key) => flatNavItems.find((item) => item.key === key))
    .filter(Boolean);
  const compact = isSidebarCollapsed && !isMobile;
  const drawerVisible = isMobile && drawerOpen;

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

  useEffect(() => {
    if (!drawerVisible) return undefined;
    const trigger = menuButtonRef.current;
    drawerRef.current?.querySelector("[aria-current='page'], nav button")?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [drawerVisible]);

  const handleLogout = () => {
    clearAuthSession();
    navigate("/login", { replace: true });
  };

  const handleNavigate = (path) => {
    if (!path) {
      return;
    }
    setDrawerOpen(false);
    navigate(path);
  };

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const navButtonClass = (item) => `flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
    activeItem.key === item.key
      ? "bg-white text-[#111827] shadow-[0_8px_22px_rgba(15,23,42,0.09)]"
      : "text-[#4b5563] hover:bg-white/75"
  }`;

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
            className={`admin-shell ${compact ? "is-collapsed" : ""}`}
          >
            {drawerVisible ? <div className="admin-drawer-backdrop" aria-hidden="true" onClick={() => setDrawerOpen(false)} /> : null}
            <aside
              id="admin-navigation"
              ref={drawerRef}
              className={`admin-sidebar ${compact ? "lg:px-2" : ""} ${drawerVisible ? "is-open" : ""}`}
              aria-label="Admin navigation"
              inert={isMobile && !drawerOpen}
              {...(drawerVisible ? { role: "dialog", "aria-modal": "true" } : {})}
            >
              <div
                className={`admin-brand ${compact ? "justify-center" : ""}`}
              >
                <img src="/villpo.svg" alt="" className="admin-brand-logo" />
                {!compact ? <div className="min-w-0"><p className="admin-brand-name">villpo<span>.</span></p><p className="admin-brand-role">{roleLabel} console</p></div> : null}
                {isMobile ? <button type="button" className="admin-drawer-close-nav" aria-label="Close menu" onClick={() => setDrawerOpen(false)}>✕</button> : null}
              </div>

              <nav className="space-y-3">
                {compact ? (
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
                        className={`${navButtonClass(item)} justify-center!`}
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
                        {group.label ? <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleGroup(group.key)}
                          className="admin-group-toggle flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9ca3af] hover:bg-white/60"
                        >
                          <span>{group.label}</span>
                          <span className="text-[11px] text-[#94a3b8]">
                            {isExpanded ? "−" : "+"}
                          </span>
                        </button> : null}
                        {isExpanded ? (
                          <div className="space-y-1.5">
                            {group.items.map((item) => (
                              <Fragment key={item.key}>
                              <button
                                type="button"
                                aria-current={
                                  activeItem.key === item.key
                                    ? "page"
                                    : undefined
                                }
                                aria-label={item.label}
                                onClick={() => item.children ? toggleGroup(item.key) : handleNavigate(item.path)}
                                aria-expanded={item.children ? Boolean(expandedGroups[item.key]) : undefined}
                                title={group.label ? `${group.label}: ${item.label}` : item.label}
                                className={navButtonClass(item)}
                              >
                                <span className="flex items-center gap-2.5">
                                  <Icon path={item.icon} />
                                  {item.label}
                                </span>
                                <span className="text-xs text-[#9ca3af]">{item.children ? (expandedGroups[item.key] ? "−" : "+") : null}</span>
                              </button>
                              {item.children && expandedGroups[item.key] ? <div className="ml-7 space-y-1 border-l border-slate-200 pl-2">{item.children.map(child => <button key={child.key} type="button" onClick={() => handleNavigate(child.path)} className="admin-subnav-item block w-full rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-white hover:text-slate-900">{child.label}</button>)}</div> : null}
                              </Fragment>
                            ))}
                          </div>
                        ) : null}
                      </section>
                    );
                  })
                )}
              </nav>

              <div className="admin-collapse-toggle mt-3">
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
                {!compact ? (
                  <>
                    <p className="text-[11px] uppercase tracking-[0.09em] text-[#94a3b8]">
                      Signed in · {roleLabel}
                    </p>
                    {authMeta?.email ? (
                      <p
                        className="mt-1 truncate text-sm font-medium text-[#1f2937]"
                        title={authMeta.email}
                      >
                        {authMeta.email}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p
                    className="truncate text-center text-xs font-medium text-[#1f2937]"
                    title={authMeta?.email || roleLabel}
                  >
                    {authMeta?.email?.slice(0, 2)?.toUpperCase() || "AD"}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 h-9 w-full rounded-lg border border-[#e5e7eb] bg-[#f8fafc] text-xs font-semibold text-[#475569] hover:bg-white"
                >
                  {compact ? "Out" : "Logout"}
                </button>
              </div>
            </aside>

            <section className="admin-workspace">
              <div className="admin-topbar">
                <button
                  ref={menuButtonRef}
                  type="button"
                  className="admin-topbar-button"
                  aria-label="Open menu"
                  aria-controls="admin-navigation"
                  aria-expanded={drawerOpen}
                  onClick={() => setDrawerOpen(true)}
                >
                  <Icon path={MENU_ICON} className="h-5 w-5 fill-current" />
                </button>
                <div className="admin-topbar-brand">
                  <img src="/villpo.svg" alt="" />
                  <span className="admin-brand-name">villpo<span>.</span></span>
                  <span className="admin-role-pill">{roleLabel}</span>
                </div>
                <Link to="/" className="admin-topbar-button" aria-label="View store" title="View store">
                  <Icon path={STORE_ICON} className="h-5 w-5 fill-current" />
                </Link>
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

                {onSearchChange || topActions ? <div className="admin-header-actions">
                  {onSearchChange ? (
                    <div className="admin-search">
                      <input
                        type="search"
                        value={searchValue}
                        onChange={(event) => onSearchChange(event.target.value)}
                        placeholder={searchPlaceholder}
                        aria-label={searchPlaceholder}
                        className="h-10 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                      />
                    </div>
                  ) : null}
                  {topActions ? (
                    <div className="admin-top-actions">
                      {topActions}
                    </div>
                  ) : null}
                </div> : null}
              </header>

              <div className="admin-content">
                {children}
                <AppFooter />
              </div>

              {tabItems.length ? <nav className="admin-tabbar" aria-label="Quick navigation">
                {tabItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={activeItem.key === item.key ? "page" : undefined}
                    onClick={() => handleNavigate(item.path)}
                  >
                    <Icon path={item.icon} className="h-5 w-5 fill-current" />
                    <span>{TAB_LABELS[item.key] || item.label}</span>
                  </button>
                ))}
                <button type="button" aria-controls="admin-navigation" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
                  <Icon path={MENU_ICON} className="h-5 w-5 fill-current" />
                  <span>Menu</span>
                </button>
              </nav> : null}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default AdminConsoleLayout;
