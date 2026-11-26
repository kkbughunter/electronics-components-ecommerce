import apiClient from "../../core/api/apiClient";

const data = response => response?.data?.data;
const eliteShopperApi = {
  listPublic: async () => data(await apiClient.get("/elite-shopper/events")),
  getPublic: async slug => data(await apiClient.get(`/elite-shopper/events/${slug}`)),
  listAdmin: async () => data(await apiClient.get("/admin/elite-shopper/events")),
  getAdmin: async id => data(await apiClient.get(`/admin/elite-shopper/events/${id}`)),
  create: async payload => data(await apiClient.post("/admin/elite-shopper/events", payload)),
  update: async (id, payload) => data(await apiClient.put(`/admin/elite-shopper/events/${id}`, payload)),
  transition: async (id, status) => data(await apiClient.post(`/admin/elite-shopper/events/${id}/status/${status}`)),
};
export default eliteShopperApi;
