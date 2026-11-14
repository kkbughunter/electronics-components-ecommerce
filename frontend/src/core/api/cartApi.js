import ENDPOINTS from "../config/endpoints";
import apiClient from "./apiClient";

const cartApi = {
  getMyCart: () => apiClient.get(ENDPOINTS.CART.ROOT),
  addItem: (data) => apiClient.post(ENDPOINTS.CART.ITEMS, data),
  updateItemQuantity: (productId, data) =>
    apiClient.patch(`${ENDPOINTS.CART.ITEMS}/${productId}`, data),
  removeItem: (productId) => apiClient.delete(`${ENDPOINTS.CART.ITEMS}/${productId}`),
  clearCart: () => apiClient.delete(ENDPOINTS.CART.ROOT),
  checkout: (data) => apiClient.post(ENDPOINTS.CART.CHECKOUT, data),
  getPendingCheckouts: () => apiClient.get("/checkout/pending"),
  verifyCheckout: (id) => apiClient.post(`/checkout/${encodeURIComponent(id)}/verify`, {}),
  closeCheckout: (id) => apiClient.post(`/checkout/${encodeURIComponent(id)}/close`, {}),
  getCheckoutReviews: () => apiClient.get("/backoffice/checkout-reviews"),
  retryCheckoutReview: (id) => apiClient.post(`/backoffice/checkout-reviews/${encodeURIComponent(id)}/retry`, {}),
};

export default cartApi;
