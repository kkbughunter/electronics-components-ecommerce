import apiClient from "./apiClient";

const locationApi = {
  getIndianStates: () => apiClient.get("/locations/india/states"),
};

export default locationApi;
