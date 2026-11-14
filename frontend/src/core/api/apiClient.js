import axios from "axios";
import ENV from "../config/env";
import { ensureFreshAuthSession, getAccessToken, getRefreshToken } from "../auth/session";

const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
});

apiClient.interceptors.request.use(async (config) => {
  let accessToken = getAccessToken();
  if ((accessToken || getRefreshToken()) && await ensureFreshAuthSession()) accessToken = getAccessToken();

  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

apiClient.interceptors.response.use((response) => response, async (error) => {
  const config = error.config;
  const isAuthRequest = String(config?.url || "").includes("/auth/");
  if (error.response?.status !== 401 || !config || config._authRetry || isAuthRequest || !getRefreshToken()) throw error;
  config._authRetry = true;
  if (!await ensureFreshAuthSession()) throw error;
  config.headers = config.headers || {};
  config.headers.Authorization = "Bearer " + getAccessToken();
  return apiClient(config);
});

export default apiClient;
