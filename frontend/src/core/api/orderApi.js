import ENDPOINTS from "../config/endpoints";
import apiClient from "./apiClient";

const readBlobError = async (err) => {
  if (err?.response?.data instanceof Blob) {
    try { err.response.data = JSON.parse(await err.response.data.text()); } catch { /* Keep the HTTP error if the body is not JSON. */ }
  }
  return err;
};

const orderApi = {
  getMyOrders: () => apiClient.get(ENDPOINTS.ORDERS.ROOT),
  getOrderDetails: (orderId) => apiClient.get(`${ENDPOINTS.ORDERS.DETAILS}/${orderId}`),
  getOrderTracking: (orderId) => apiClient.get(`${ENDPOINTS.ORDERS.TRACKING}/${orderId}/tracking`),
  getAdminOrders: async ({ page = 0, size = 20, source } = {}) => {
    try {
      return await apiClient.get(ENDPOINTS.ORDERS.ADMIN_LIST, {
        params: { page, size, ...(source ? { source } : {}) },
      });
    } catch (err) {
      if (err?.response?.status !== 404) {
        throw err;
      }
      return apiClient.get("/orders/admin", {
        params: { page, size, ...(source ? { source } : {}) },
      });
    }
  },
  downloadShippingLabels: async (orderIds) => {
    let response;
    try {
      response = await apiClient.post(ENDPOINTS.ORDERS.ADMIN_SHIPPING_LABELS, { orderIds }, { responseType: "blob" });
    } catch (err) {
      throw await readBlobError(err);
    }
    const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `shipping-labels-${new Date().toISOString().slice(0, 10)}.pdf`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  updateAdminOrderStatus: async (orderId, data) => {
    try {
      return await apiClient.patch(`${ENDPOINTS.ORDERS.ADMIN_UPDATE_STATUS}/${orderId}/status`, data);
    } catch (err) {
      if (err?.response?.status !== 404) {
        throw err;
      }
      return apiClient.patch(`/orders/admin/${orderId}/status`, data);
    }
  },
};

export default orderApi;
