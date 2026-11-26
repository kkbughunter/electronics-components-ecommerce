import AdminConsoleLayout from "../components/AdminConsoleLayout";
import CreateProductForm from "../components/CreateProductForm";
import useAdminDashboard from "../hooks/useAdminDashboard";
import { useData } from "../../backoffice/shared/hooks";
export default function AdminCreateProductView() {
  const dashboard=useAdminDashboard();const company=useData("/admin/company-detail");
  return <AdminConsoleLayout activeNav="products" title="Add Product" subtitle="Create product, supplier pricing and inventory on its own page.">
    {dashboard.error&&<p role="alert" className="admin-feedback is-error">{dashboard.error}</p>}{dashboard.success&&<p role="status" className="admin-feedback is-success">{dashboard.success}</p>}
    <CreateProductForm form={dashboard.createForm} categories={dashboard.categories} vendors={dashboard.vendors} vendorError={dashboard.vendorError} isLoadingVendors={dashboard.isLoadingVendors} isLoadingCategories={dashboard.isLoadingCategories} isCreatingProduct={dashboard.isCreatingProduct} createFiles={dashboard.createFiles} onFilesChange={dashboard.handleCreateFilesChange} onChange={dashboard.handleCreateFormChange} onSubmit={dashboard.createProduct} feePercentage={company.data?.paymentFeePercentage??2}/>
  </AdminConsoleLayout>;
}
