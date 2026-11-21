import { useRef } from "react";
import { calculateProfit } from "../utils/profitCalculator";

const CreateProductForm = ({
  form,
  categories,
  vendors = [],
  vendorError,
  isLoadingVendors,
  isLoadingCategories,
  isCreatingProduct,
  createFiles,
  onFilesChange,
  onChange,
  onSubmit,
  feePercentage = 2,
}) => {
  const descriptionRef = useRef(null);
  const price = Number(form.price || 0);
  const maxPrice = Number(form.maxPrice || form.price || 0);
  const savePercentage =
    maxPrice > price && maxPrice > 0 ? Math.round(((maxPrice - price) / maxPrice) * 100) : 0;
  const purchaseCost=Number(form.purchaseUnitPrice||0)/Math.max(1,Number(form.piecesPerUnit||1));
  const profit=calculateProfit({purchaseCost,sellingPrice:price,feePercentage});

  const updateDescription = (nextValue) => {
    onChange({
      target: {
        name: "description",
        value: nextValue,
        type: "text",
      },
    });
  };

  const applyDescriptionFormat = (type) => {
    const input = descriptionRef.current;
    if (!input) {
      return;
    }

    const current = form.description || "";
    const start = input.selectionStart ?? current.length;
    const end = input.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    let formatted = selected;
    if (type === "bold") {
      formatted = `**${selected || "text"}**`;
    } else if (type === "italic") {
      formatted = `*${selected || "text"}*`;
    } else if (type === "bullet") {
      formatted = `- ${selected || "item"}`;
    } else if (type === "number") {
      formatted = `1. ${selected || "item"}`;
    }

    const nextValue = `${current.slice(0, start)}${formatted}${current.slice(end)}`;
    updateDescription(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      const caret = start + formatted.length;
      input.setSelectionRange(caret, caret);
    });
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Add Product</h2>
          <p className="mt-1 text-sm text-slate-600">Create a product with pricing, tax, and stock details.</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          {savePercentage > 0 ? `Current offer: Save ${savePercentage}%` : "No discount set"}
        </div>
      </div>

      <form className="mt-5 space-y-4" onSubmit={onSubmit}>
        <section className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-700">Product Name</span>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={onChange}
              placeholder="Enter product name"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              required
            />
          </label>

          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-700">Description</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyDescriptionFormat("bold")}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
              >
                Bold
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionFormat("italic")}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
              >
                Italic
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionFormat("bullet")}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
              >
                Bullet
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionFormat("number")}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
              >
                Number
              </button>
            </div>
            <textarea
              required
              ref={descriptionRef}
              name="description"
              value={form.description}
              onChange={onChange}
              rows={3}
              placeholder="Enter product description"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="text-xs text-slate-500">Supports basic markdown-style text formatting.</p>
          </label>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Tax & Supplier</p>
          {vendorError && <p role="alert" className="mb-3 text-sm text-red-700">{vendorError}</p>}
          {!isLoadingVendors && !vendorError && !vendors.length && <p className="mb-3 text-sm text-amber-700">Add an active vendor in Vendors before creating a product.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">HSN code</span>
              <input name="hsnCode" value={form.hsnCode} onChange={onChange} required pattern="[0-9]{4}|[0-9]{6}|[0-9]{8}" maxLength={8} inputMode="numeric" placeholder="4, 6 or 8 digits" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Vendor</span>
              <select name="vendorId" value={form.vendorId} onChange={onChange} required disabled={isLoadingVendors} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                <option value="">{isLoadingVendors ? "Loading vendors..." : "Select active vendor"}</option>
                {vendors.map(vendor => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
              </select>
            </label>
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Vendor product name / reference</span>
              <input name="vendorProductName" value={form.vendorProductName} onChange={onChange} required maxLength={255} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Purchase unit (PCS, BOX, PACK)</span>
              <input name="vendorUnit" value={form.vendorUnit} onChange={onChange} required maxLength={20} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Pieces per purchase unit</span>
              <input type="number" name="piecesPerUnit" value={form.piecesPerUnit} onChange={onChange} required min="1" step="1" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Purchase price per unit</span>
              <input type="number" name="purchaseUnitPrice" value={form.purchaseUnitPrice} onChange={onChange} required min="0" step="0.01" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-600">Stock and selling price are per piece. Purchase cost per piece: {form.purchaseUnitPrice !== "" && Number(form.piecesPerUnit) > 0 ? (Number(form.purchaseUnitPrice) / Number(form.piecesPerUnit)).toFixed(4) : "?"}. Selling price must be higher.</p>
          <div className="mt-3 grid gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm sm:grid-cols-4" aria-label="Profit calculator"><span>Policy cost: ₹{profit.purchaseCost.toFixed(2)}</span><span>Collection fee ({Number(feePercentage)}%): ₹{profit.collectionFee.toFixed(2)}</span><span>Selling: ₹{price.toFixed(2)}</span><strong className={profit.profit>=0?"text-emerald-700":"text-rose-700"}>Estimated profit: ₹{profit.profit.toFixed(2)}</strong></div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Pricing & Inventory</p>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Selling Price</span>
              <input
                type="number"
                name="price"
                value={form.price}
                onChange={onChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Max Price</span>
              <input
                type="number"
                name="maxPrice"
                value={form.maxPrice}
                onChange={onChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">GST %</span>
              <input
                type="number"
                name="gstPercentage"
                value={form.gstPercentage}
                onChange={onChange}
                min="0"
                max="100"
                step="0.01"
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Stock Qty</span>
              <input
                type="number"
                name="stockQuantity"
                value={form.stockQuantity}
                onChange={onChange}
                min="0"
                step="1"
                placeholder="0"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Shipping Specs</p>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Width (cm)</span>
              <input
                type="number"
                name="widthCm"
                value={form.widthCm}
                onChange={onChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Height (cm)</span>
              <input
                type="number"
                name="heightCm"
                value={form.heightCm}
                onChange={onChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Weight (kg)</span>
              <input
                type="number"
                name="weightKg"
                value={form.weightKg}
                onChange={onChange}
                min="0"
                step="0.001"
                placeholder="0.000"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
            </label>
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-700">Category</span>
            <select
              required
              name="categoryId"
              value={form.categoryId}
              onChange={onChange}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">
                {isLoadingCategories ? "Loading categories..." : "Select category"}
              </option>
              {categories.map((category) => (
                <option key={category.categoryId} value={category.categoryId}>
                  {category.categoryName}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-700">Product Tag</span>
            <select
              name="productTag"
              value={form.productTag}
              onChange={onChange}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">No tag</option>
              <option value="FLASH_SALES">Flash Sales</option>
              <option value="TRENDING_PRODUCTS">Trending Products</option>
            </select>
          </label>

          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-700">Upload Product Images</span>
            <input
              required
              type="file"
              accept="image/*"
              multiple
              onChange={onFilesChange}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            />
            <p className="text-xs text-slate-500">
              On create, images upload automatically and first image becomes main image.
              {createFiles?.length ? ` Selected: ${createFiles.length} file(s).` : ""}
            </p>
          </label>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="isActive"
              checked={form.isActive}
              onChange={onChange}
              className="h-4 w-4"
            />
            <span className="text-sm font-medium text-slate-700">Active product</span>
          </label>

          <button
            type="submit"
            disabled={isCreatingProduct || isLoadingVendors || !vendors.length}
            className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreatingProduct ? "Creating..." : "Create Product"}
          </button>
        </div>
      </form>
    </article>
  );
};

export default CreateProductForm;
