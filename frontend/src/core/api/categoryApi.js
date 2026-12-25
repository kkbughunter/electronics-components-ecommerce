import ENDPOINTS from "../config/endpoints";
import apiClient from "./apiClient";
import singleImageRequest from "./singleImageRequest";

const categoryApi = {
  getAllCategories: () => apiClient.get(ENDPOINTS.CATEGORIES.LIST),
  createCategory: (data, file) => apiClient.post(ENDPOINTS.CATEGORIES.CREATE, singleImageRequest(data, file)),
  updateCategory: (id, data, file) => apiClient.put(`${ENDPOINTS.CATEGORIES.LIST}/${id}`, singleImageRequest(data, file)),
  deleteCategory: (id) => apiClient.delete(`${ENDPOINTS.CATEGORIES.LIST}/${id}`),
  // categoryIds is the full pinned list in storefront order; anything omitted is unpinned.
  setPinnedCategories: (categoryIds) => apiClient.put(`${ENDPOINTS.CATEGORIES.LIST}/pins`, { categoryIds }),
};

export default categoryApi;
