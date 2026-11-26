import apiClient from "./apiClient";

const couponApi = {
  list: () => apiClient.get("/admin/coupons"),
  create: (data) => apiClient.post("/admin/coupons", data),
  update: (id, data) => apiClient.put(`/admin/coupons/${id}`, data),
  remove: (id) => apiClient.delete(`/admin/coupons/${id}`),
};

export default couponApi;
