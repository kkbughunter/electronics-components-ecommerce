// Filters for the admin Products page. "ALL" or "" means "not filtered"; these values are never sent to the API.
export const EMPTY_PRODUCT_FILTERS = {
  status: "ALL",
  stock: "ALL",
  categoryId: "ALL",
  gst: "ALL",
  minPrice: "",
  maxPrice: "",
  tag: "ALL",
};

export const GST_RATE_OPTIONS = [0, 5, 12, 18, 28];

const isUnset = (value) => value === undefined || value === null || value === "" || value === "ALL";

/** Turns page state into query params, dropping every unset filter. */
export const toProductQueryParams = (state) => {
  const params = { page: state.page, size: state.size };
  if (state.q) params.q = state.q;
  if (state.sort) params.sort = state.sort;
  ["status", "stock", "categoryId", "gst", "minPrice", "maxPrice", "tag"].forEach((key) => {
    if (!isUnset(state[key])) params[key] = state[key];
  });
  return params;
};

export const countActiveProductFilters = (state) =>
  Object.keys(EMPTY_PRODUCT_FILTERS).filter((key) => !isUnset(state[key])).length;
