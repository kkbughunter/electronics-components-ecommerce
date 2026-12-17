import ENDPOINTS from "../config/endpoints";
import apiClient from "./apiClient";

const productApi = {
  getCreationVendors: () => apiClient.get("/products/creation-vendors"),
  activateProduct: (productId) => apiClient.patch(`${ENDPOINTS.PRODUCTS.UPDATE}/${productId}/activate`),
  deactivateProduct: (productId) => apiClient.patch(`${ENDPOINTS.PRODUCTS.UPDATE}/${productId}/deactivate`),
  exportProducts: () => apiClient.get(`${ENDPOINTS.PRODUCTS.ADMIN_LIST}/export`),
  importProducts: (rows) => apiClient.post(`${ENDPOINTS.PRODUCTS.ADMIN_LIST}/import`, { rows }),
  getActiveProducts: (params) =>
    apiClient.get(ENDPOINTS.PRODUCTS.ACTIVE_LIST, { params }),
  getActiveCategoriesWithProducts: (params) =>
    apiClient.get(ENDPOINTS.PRODUCTS.ACTIVE_CATEGORIES_WITH_PRODUCTS, { params }),
  getAdminProducts: (params) =>
    apiClient.get(ENDPOINTS.PRODUCTS.ADMIN_LIST, { params }),
  getAdminCategoriesWithProducts: (params) =>
    apiClient.get(ENDPOINTS.PRODUCTS.ADMIN_CATEGORIES_WITH_PRODUCTS, { params }),
  createProduct: (data) =>
    apiClient.post(ENDPOINTS.PRODUCTS.CREATE, data),
  updateProduct: (productId, data) =>
    apiClient.put(`${ENDPOINTS.PRODUCTS.UPDATE}/${productId}`, data),
  getProductDetails: (productId) =>
    apiClient.get(`${ENDPOINTS.PRODUCTS.DETAILS}/${productId}/details`),
  getExternalOffers: (productId) =>
    apiClient.get(`/products/${productId}/external-offers`),
  getAdminExternalOffers: (productId) =>
    apiClient.get(`/admin/products/${productId}/external-offers`),
  createExternalOffer: (productId, data) =>
    apiClient.post(`/admin/products/${productId}/external-offers`, data),
  updateExternalOffer: (productId, offerId, data) =>
    apiClient.put(`/admin/products/${productId}/external-offers/${offerId}`, data),
  deleteExternalOffer: (productId, offerId) =>
    apiClient.delete(`/admin/products/${productId}/external-offers/${offerId}`),
  getProductImages: (productId) =>
    apiClient.get(`${ENDPOINTS.PRODUCTS.IMAGES}/${productId}/images`),
  getActiveProductsByCategory: (categoryId, params) =>
    apiClient.get(`${ENDPOINTS.PRODUCTS.DETAILS}/category/${categoryId}/active`, { params }),
  uploadProductImages: (productId, files) => {
    const formData = new FormData();
    Array.from(files || []).forEach((file) => formData.append("files", file));
    return apiClient.post(`${ENDPOINTS.PRODUCTS.IMAGES}/${productId}/images`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },
  deleteProductImage: (productId, uploadId) =>
    apiClient.delete(`${ENDPOINTS.PRODUCTS.IMAGES}/${productId}/images/${uploadId}`),
  getProductReviews: (productId) =>
    apiClient.get(`${ENDPOINTS.PRODUCTS.REVIEWS}/${productId}/reviews`),
  saveProductReview: (productId, data) =>
    apiClient.post(`${ENDPOINTS.PRODUCTS.REVIEWS}/${productId}/reviews`, data),
};

export default productApi;
