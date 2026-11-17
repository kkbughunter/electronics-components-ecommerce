import CompanyView from "../backoffice/CompanyView";
import VendorsView, { VendorDetailView } from "../backoffice/VendorsView";
import VendorItemsView, { VendorItemDetailView } from "../backoffice/VendorItemsView";
import PurchasesView from "../backoffice/PurchasesView";
import CustomersView from "../backoffice/CustomersView";
import SalesView from "../backoffice/SalesView";
import PriceChangesView from "../backoffice/PriceChangesView";
import { Navigate } from "react-router-dom";
import { createElement } from "react";
import AdminCategoriesView from "./views/AdminCategoriesView";
import ProtectedRoute from "../../core/auth/ProtectedRoute";
import AdminCreateProductView from "./views/AdminCreateProductView";
import AdminCustomersView from "./views/AdminCustomersView";
import AdminHomeView from "./views/AdminHomeView";
import AdminInvoicesView from "./views/AdminInvoicesView";
import AdminMainBannersView from "./views/AdminMainBannersView";
import AdminOrdersView from "./views/AdminOrdersView";
import AdminOrderDetailView from "./views/AdminOrderDetailView";
import AdminPaymentsView from "./views/AdminPaymentsView";
import AdminPaymentGatewaysView from "./views/AdminPaymentGatewaysView";
import AdminProductsView from "./views/AdminProductsView";
import AdminSlidersView from "./views/AdminSlidersView";
import AdminReportsView from "./views/AdminReportsView";

const superAdminPages = [
  ["", AdminHomeView],
  ["company", CompanyView],
  ["vendors", VendorsView],
  ["vendors/:vendorId", VendorDetailView],
  ["vendor-items", VendorItemsView],
  ["vendor-items/:productId", VendorItemDetailView],
  ["purchases", PurchasesView],
  ["price-changes", PriceChangesView],
  ["products", AdminProductsView],
  ["products/new", AdminCreateProductView],
  ["categories", AdminCategoriesView],
  ["sliders", AdminSlidersView],
  ["main-banners", AdminMainBannersView],
  ["customers", AdminCustomersView],
  ["payments", AdminPaymentsView],
  ["payment-gateways", AdminPaymentGatewaysView],
  ["invoices", AdminInvoicesView],
  ["reports", AdminReportsView],
];

const adminRoutes = [
  ...["/admin", "/superadmin"].flatMap(prefix => [["business-customers", CustomersView], ["sales/new", SalesView]].map(([path, View]) => ({
    path: `${prefix}/${path}`,
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}>{createElement(View)}</ProtectedRoute>,
  }))),
  ...superAdminPages.map(([path, View]) => ({
    path: `/superadmin${path ? `/${path}` : ""}`,
    element: <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}>{createElement(View)}</ProtectedRoute>,
  })),
  ...["/admin", "/admin/orders", "/superadmin/orders"].map((path) => ({
    path,
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}><AdminOrdersView /></ProtectedRoute>,
  })),
  ...["/admin", "/superadmin"].map((prefix) => ({
    path: `${prefix}/orders/:orderId`,
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}><AdminOrderDetailView /></ProtectedRoute>,
  })),
  {
    path: "/admin/invoices",
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}><AdminInvoicesView /></ProtectedRoute>,
  },
  ...superAdminPages.filter(([path]) => path && path !== "invoices" && !path.includes(":")).map(([path]) => ({
    path: `/admin/${path}`,
    element: <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}><Navigate to={`/superadmin/${path}`} replace /></ProtectedRoute>,
  })),
];

export default adminRoutes;
