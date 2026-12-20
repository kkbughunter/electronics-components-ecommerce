import CompanyView from "../backoffice/company/CompanyView";
import FinanceView from "../backoffice/finance/FinanceView";
import OverallReportView from "../backoffice/reports/OverallReportView";
import OrderProfitView from "../backoffice/reports/OrderProfitView";
import VendorsView, { VendorDetailView } from "../backoffice/vendors/VendorsView";
import VendorItemsView, { VendorItemDetailView } from "../backoffice/vendors/VendorItemsView";
import PurchasesView from "../backoffice/purchasing/PurchasesView";
import PurchaseOrderEditorView from "../backoffice/purchasing/PurchaseOrderEditorView";
import PurchaseOrderDetailsView from "../backoffice/purchasing/PurchaseOrderDetailsView";
import CustomersView from "../backoffice/customers/CustomersView";
import SalesView from "../backoffice/sales/SalesView";
import PriceChangesView from "../backoffice/pricing/PriceChangesView";
import { Navigate } from "react-router-dom";
import { createElement } from "react";
import AdminCategoriesView from "./views/AdminCategoriesView";
import ProtectedRoute from "../../core/auth/ProtectedRoute";
import AdminCreateProductView from "./views/AdminCreateProductView";
import AdminHomeView from "./views/AdminHomeView";
import AdminMainBannersView from "./views/AdminMainBannersView";
import AdminOrdersView from "./views/AdminOrdersView";
import AdminOrderDetailView from "./views/AdminOrderDetailView";
import AdminPaymentGatewaysView from "./views/AdminPaymentGatewaysView";
import AdminProductsView from "./views/AdminProductsView";
import AdminSlidersView from "./views/AdminSlidersView";
import AdminReportsView from "./views/AdminReportsView";
import AdminUpdateProductView from "./views/AdminUpdateProductView";
import AdminCouponsView from "./views/AdminCouponsView";
import EliteShopperAdminView from "../elite-shopper/admin/EliteShopperAdminView";
import InnovationAdmin from "../innovation/admin/InnovationAdmin";
import InnovationEditor from "../innovation/admin/InnovationEditor";
import InnovationDetail from "../innovation/InnovationDetail";
import OurProductsAdmin from "../our-products/admin/OurProductsAdmin";
import OurProductEditor from "../our-products/admin/OurProductEditor";
import SiteThemeAdmin from "../site-theme/admin/SiteThemeAdmin";

const superAdminPages = [
  ["", AdminHomeView],
  ["company", CompanyView],
  ["finance", FinanceView],
  ["overall-report", OverallReportView],
  ["order-profit", OrderProfitView],
  ["vendors", VendorsView],
  ["vendors/:vendorId", VendorDetailView],
  ["vendor-items", VendorItemsView],
  ["vendor-items/:productId", VendorItemDetailView],
  ["purchases", PurchasesView],
  ["purchases/new", PurchaseOrderEditorView],
  ["purchases/:orderId", PurchaseOrderDetailsView],
  ["purchases/:orderId/edit", PurchaseOrderEditorView],
  ["price-changes", PriceChangesView],
  ["products", AdminProductsView],
  ["products/new", AdminCreateProductView],
  ["products/:productId/edit", AdminUpdateProductView],
  ["categories", AdminCategoriesView],
  ["sliders", AdminSlidersView],
  ["main-banners", AdminMainBannersView],
  ["site-theme", SiteThemeAdmin],
  ["customers", CustomersView],
  ["payment-gateways", AdminPaymentGatewaysView],
  ["coupons", AdminCouponsView],
  ["elite-shopper", EliteShopperAdminView],
  ["innovation", InnovationAdmin],
  ["innovation/new", InnovationEditor],
  ["innovation/:id/edit", InnovationEditor],
  ["innovation/:id/preview", () => <InnovationDetail preview />],
  ["our-products", OurProductsAdmin],
  ["our-products/new", OurProductEditor],
  ["our-products/:id/edit", OurProductEditor],
  ["reports", AdminReportsView],
];

const adminRoutes = [
  ...["/admin", "/superadmin"].flatMap(prefix => [["sales/new", SalesView]].map(([path, View]) => ({
    path: `${prefix}/${path}`,
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}>{createElement(View)}</ProtectedRoute>,
  }))),
  {
    path: "/admin/customers",
    element: <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}><CustomersView /></ProtectedRoute>,
  },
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
  ...superAdminPages.filter(([path]) => path && path !== "customers" && !path.includes(":")).map(([path]) => ({
    path: `/admin/${path}`,
    element: <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}><Navigate to={`/superadmin/${path}`} replace /></ProtectedRoute>,
  })),
];

export default adminRoutes;
