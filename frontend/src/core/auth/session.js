import { isJwtExpired, parseJwtPayload } from "./jwt";
import axios from "axios";
import ENV from "../config/env";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const AUTH_META_KEY = "authMeta";
const REMEMBER_ME_KEY = "rememberMe";
export const AUTH_SESSION_EXPIRED_EVENT = "auth-session-expired";
let refreshPromise;

export const isRememberedSession = () => {
  const remembered = localStorage.getItem(REMEMBER_ME_KEY);
  return remembered === "true" || (remembered === null && Boolean(localStorage.getItem(REFRESH_TOKEN_KEY)));
};

const tokenStorage = () => isRememberedSession() ? localStorage : sessionStorage;

const normalizeRoles = (roles) => {
  if (!Array.isArray(roles)) {
    return [];
  }

  return roles
    .map((role) => (typeof role === "string" ? role.trim().toUpperCase() : ""))
    .filter(Boolean);
};

const parseJsonSafely = (value, fallbackValue) => {
  if (!value) {
    return fallbackValue;
  }

  try {
    return JSON.parse(value);
  } catch {
    return fallbackValue;
  }
};

export const clearAuthSession = () => {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
    storage.removeItem(AUTH_META_KEY);
  }
  localStorage.removeItem(REMEMBER_ME_KEY);
};

export const getAccessToken = () => tokenStorage().getItem(ACCESS_TOKEN_KEY);

export const getRefreshToken = () => tokenStorage().getItem(REFRESH_TOKEN_KEY);

export const getUserRoles = () => {
  const accessToken = getAccessToken();
  const payload = parseJwtPayload(accessToken);
  return normalizeRoles(payload?.roles);
};

export const getAuthMeta = () => {
  const parsed = parseJsonSafely(tokenStorage().getItem(AUTH_META_KEY), {});
  const meta = parsed && typeof parsed === "object" ? parsed : {};
  return {
    ...meta,
    roles: getUserRoles(),
  };
};

export const getPrimaryRole = () => {
  const roles = getUserRoles();
  if (roles.includes("SUPER_ADMIN")) return "SUPER_ADMIN";
  if (roles.includes("ADMIN")) return "ADMIN";
  if (roles.includes("USER")) {
    return "USER";
  }
  return null;
};

export const getHomePathByRole = () => {
  const role = getPrimaryRole();
  if (role === "ADMIN") {
    return "/admin/orders";
  }
  if (role === "SUPER_ADMIN") {
    return "/superadmin";
  }
  if (role === "USER") {
    return "/client";
  }
  return "/login";
};

export const isAuthenticated = () => {
  const accessToken = getAccessToken();
  return Boolean(accessToken && (!isJwtExpired(accessToken) || getRefreshToken()));
};

export const hasAnyRole = (allowedRoles) => {
  if (!Array.isArray(allowedRoles) || !allowedRoles.length) {
    return true;
  }

  const currentRoles = getUserRoles();
  return allowedRoles.some((role) =>
    currentRoles.includes(String(role).toUpperCase()),
  );
};

export const setAuthSession = (authData, rememberMe = isRememberedSession()) => {
  const accessToken = authData?.accessToken;
  if (!accessToken) {
    throw new Error("Access token is missing in login response");
  }

  const payload = parseJwtPayload(accessToken);
  if (!payload || payload.type !== "access") {
    throw new Error("Invalid access token payload");
  }

  if (isJwtExpired(accessToken)) {
    throw new Error("Access token is expired");
  }

  const tokenRoles = normalizeRoles(payload?.roles);
  const roles = tokenRoles;

  if (!roles.length) {
    throw new Error("Role not found in login response");
  }

  const storage = rememberMe ? localStorage : sessionStorage;
  for (const target of [localStorage, sessionStorage]) {
    target.removeItem(ACCESS_TOKEN_KEY);
    target.removeItem(REFRESH_TOKEN_KEY);
    target.removeItem(AUTH_META_KEY);
  }
  localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? "true" : "false");
  storage.setItem(ACCESS_TOKEN_KEY, accessToken);

  if (authData?.refreshToken) {
    storage.setItem(REFRESH_TOKEN_KEY, authData.refreshToken);
  }

  storage.setItem(
    AUTH_META_KEY,
    JSON.stringify({
      userId: payload?.sub || null,
      email: payload?.email || null,
      tokenType: authData?.tokenType || "Bearer",
      expiresInSeconds: authData?.expiresInSeconds || null,
    }),
  );
};

const needsRefresh = (token) => {
  const exp = parseJwtPayload(token)?.exp;
  return !Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000) + 30;
};

export const refreshAuthSession = async ({ redirectOnFailure = true } = {}) => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearAuthSession();
    if (redirectOnFailure) window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
    return false;
  }
  if (!refreshPromise) {
    refreshPromise = axios.post(ENV.API_BASE_URL + "/auth/refresh-token", { refreshToken })
      .then((response) => {
        const refreshed = response?.data?.data;
        setAuthSession(refreshed, isRememberedSession());
        return true;
      })
      .catch(() => {
        clearAuthSession();
        if (redirectOnFailure) window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
        return false;
      })
      .finally(() => { refreshPromise = undefined; });
  }
  return refreshPromise;
};

export const restoreAuthSession = async () => {
  const accessToken = getAccessToken();
  if (!accessToken || needsRefresh(accessToken)) return refreshAuthSession({ redirectOnFailure: false });
  return true;
};

export const ensureFreshAuthSession = async () => {
  const accessToken = getAccessToken();
  if (accessToken && !needsRefresh(accessToken)) return true;
  return refreshAuthSession();
};
