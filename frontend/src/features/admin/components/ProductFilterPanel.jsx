import { useState } from "react";
import { EMPTY_PRODUCT_FILTERS, GST_RATE_OPTIONS, countActiveProductFilters } from "../utils/productFilters";

const fieldClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800";
const labelClass = "space-y-1 text-xs font-semibold text-slate-600";

const ProductFilterPanel = ({ filters, categories = [], onApply, onClear }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const activeCount = countActiveProductFilters(filters);
  const priceRangeInvalid =
    draft.minPrice !== "" && draft.maxPrice !== "" && Number(draft.minPrice) > Number(draft.maxPrice);

  const open = () => {
    setDraft(filters);
    setIsOpen((value) => !value);
  };

  const update = (key) => (event) => setDraft((value) => ({ ...value, [key]: event.target.value }));

  const apply = () => {
    if (priceRangeInvalid) return;
    onApply(draft);
    setIsOpen(false);
  };

  const clear = () => {
    setDraft({ ...EMPTY_PRODUCT_FILTERS });
    onClear();
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={open}
        aria-expanded={isOpen}
        aria-label="Open product filters"
        className="flex h-10 items-center gap-2 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
          <path d="M3 5h18v2l-7 7v5l-4 2v-7L3 7V5z" />
        </svg>
        Filter
        {activeCount > 0 ? (
          <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] text-white">{activeCount}</span>
        ) : null}
      </button>

      {isOpen ? (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,520px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Filter products</h3>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setIsOpen(false)}
              className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
            >
              Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Status
              <select value={draft.status} onChange={update("status")} className={fieldClass}>
                <option value="ALL">All products</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <label className={labelClass}>
              Stock
              <select value={draft.stock} onChange={update("stock")} className={fieldClass}>
                <option value="ALL">Any stock</option>
                <option value="IN">In stock</option>
                <option value="LOW">Low stock (1-5)</option>
                <option value="OUT">Out of stock</option>
              </select>
            </label>
            <label className={labelClass}>
              Category
              <select value={draft.categoryId} onChange={update("categoryId")} className={fieldClass}>
                <option value="ALL">All categories</option>
                {categories.map((category) => (
                  <option key={category.categoryId} value={category.categoryId}>
                    {category.categoryName}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              GST rate
              <select value={draft.gst} onChange={update("gst")} className={fieldClass}>
                <option value="ALL">Any rate</option>
                {GST_RATE_OPTIONS.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}%
                  </option>
                ))}
              </select>
            </label>
            <div className={`${labelClass} sm:col-span-2`}>
              <span>Price (INR)</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.minPrice}
                  onChange={update("minPrice")}
                  placeholder="Min"
                  aria-label="Minimum price"
                  className={`${fieldClass} min-w-0`}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.maxPrice}
                  onChange={update("maxPrice")}
                  placeholder="Max"
                  aria-label="Maximum price"
                  className={`${fieldClass} min-w-0`}
                />
              </div>
              {priceRangeInvalid ? <p className="text-xs font-normal text-rose-600">Minimum price cannot be more than maximum price.</p> : null}
            </div>
            <label className={`${labelClass} sm:col-span-2`}>
              Tag
              <select value={draft.tag} onChange={update("tag")} className={fieldClass}>
                <option value="ALL">Any tag</option>
                <option value="FLASH_SALES">Flash Sales</option>
                <option value="TRENDING_PRODUCTS">Trending Products</option>
                <option value="NONE">No tag</option>
              </select>
            </label>
          </div>

          <div className="mt-4 flex justify-between border-t border-slate-100 pt-3">
            <button type="button" onClick={clear} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              Clear filters
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={priceRangeInvalid}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Apply filters
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ProductFilterPanel;
