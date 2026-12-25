import { useState } from "react";
import AdminRightPanel from "../components/AdminRightPanel";
import CreateProductForm from "../components/CreateProductForm";
import { useNavigate } from "react-router-dom";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import ProductTable from "../components/ProductTable";
import ProductTransfer from "../components/ProductTransfer";
import { hasAnyRole } from "../../../core/auth/session";
import productApi from "../../../core/api/productApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import useAdminDashboard from "../hooks/useAdminDashboard";
import ProductFilterPanel from "../components/ProductFilterPanel";
import { EMPTY_PRODUCT_FILTERS } from "../utils/productFilters";

const AdminProductsView = ({ createInitiallyOpen = false }) => {
  const [isCreateOpen, setIsCreateOpen] = useState(createInitiallyOpen);
  const [togglingProductId, setTogglingProductId] = useState(null);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });
  const navigate = useNavigate();
  const {
    filters,
    products,
    pageMeta,
    isLoadingProducts,
    error,
    updateSearch,
    updateSort,
    applyProductFilters,
    goToPage,
    refreshProducts,
    categories,
    vendors,
    vendorError,
    isLoadingVendors,
    createForm,
    isLoadingCategories,
    isCreatingProduct,
    createFiles,
    success,
    handleCreateFormChange,
    handleCreateFilesChange,
    createProduct,
  } = useAdminDashboard();
  const isSuperAdmin = hasAnyRole(["SUPER_ADMIN"]);

  const toggleActive = async (product) => {
    const deactivating = Boolean(product.isActive);
    if (deactivating && !window.confirm(`Deactivate "${product.name}"? It will be hidden from the store and customers can no longer buy it. You can activate it again at any time.`)) return;
    setTogglingProductId(product.productId);
    setStatusMessage({ type: "", text: "" });
    try {
      await (deactivating ? productApi.deactivateProduct(product.productId) : productApi.activateProduct(product.productId));
      setStatusMessage({ type: "success", text: deactivating ? `"${product.name}" is now inactive and hidden from the store.` : `"${product.name}" is active again.` });
      refreshProducts();
    } catch (err) {
      setStatusMessage({ type: "error", text: getApiErrorMessage(err, deactivating ? "Unable to deactivate product." : "Unable to activate product. Complete its details and main image first.") });
    } finally {
      setTogglingProductId(null);
    }
  };

  return (
    <AdminConsoleLayout
      activeNav="products"
      title="Products"
      subtitle="Product catalog listing with key inventory and pricing information."
      searchValue={filters.q}
      onSearchChange={updateSearch}
      searchPlaceholder="Search products..."
      topActions={
        <div className="flex flex-wrap justify-end gap-2">
          {hasAnyRole(["SUPER_ADMIN"]) && <ProductTransfer onImported={refreshProducts} />}
          <ProductFilterPanel
            filters={filters}
            categories={categories}
            onApply={applyProductFilters}
            onClear={() => applyProductFilters(EMPTY_PRODUCT_FILTERS)}
          />
          <button
            type="button"
            onClick={refreshProducts}
            className="h-10 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155]"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/superadmin/products/new")}
            className="h-10 rounded-xl bg-[#0f172a] px-3 text-xs font-semibold text-white"
          >
            + New Product
          </button>
        </div>
      }
    >
      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {statusMessage.text ? (
        <p role={statusMessage.type === "error" ? "alert" : "status"} className={`admin-feedback ${statusMessage.type === "error" ? "is-error" : "is-success"}`}>
          {statusMessage.text}
        </p>
      ) : null}
      <ProductTable
        readOnly
        onToggleActive={isSuperAdmin ? toggleActive : null}
        togglingProductId={togglingProductId}
        enableRowNavigation
        products={products}
        sort={filters.sort}
        onSortChange={updateSort}
        isLoading={isLoadingProducts}
        pageMeta={pageMeta}
        onPrev={() => goToPage(Math.max(pageMeta.page - 1, 0))}
        onNext={() => goToPage(pageMeta.page + 1)}
      />
      <AdminRightPanel
        isOpen={isCreateOpen}
        title="Add Product"
        subtitle="Add images, pricing and inventory without leaving your catalog."
        busy={isCreatingProduct}
        onClose={() => {
          setIsCreateOpen(false);
          if (createInitiallyOpen)
            navigate("/superadmin/products", { replace: true });
        }}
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
        <CreateProductForm
          form={createForm}
          categories={categories}
          vendors={vendors}
          vendorError={vendorError}
          isLoadingVendors={isLoadingVendors}
          isLoadingCategories={isLoadingCategories}
          isCreatingProduct={isCreatingProduct}
          createFiles={createFiles}
          onFilesChange={handleCreateFilesChange}
          onChange={handleCreateFormChange}
          onSubmit={createProduct}
        />
      </AdminRightPanel>
    </AdminConsoleLayout>
  );
};

export default AdminProductsView;
