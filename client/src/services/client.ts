import axios from "axios";
import {
  clearAccessToken,
  getAccessToken,
  notifySessionExpired,
  setAccessToken,
} from "../shared/constants/tokenStore";
import { toApiError } from "./http";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** A 401 from these means "wrong credentials" or "no session", not "your
 *  access token ran out", so refreshing and retrying would be wrong. */
const NO_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/refresh",
  "/auth/logout",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let refreshPromise: Promise<any> | null = null;

/** Swaps the refresh cookie for a new access token. Concurrent callers share
 *  one request, because each refresh token can only be exchanged once. */
export function refreshSession() {
  refreshPromise ??= apiClient
    .post("/auth/refresh")
    .then((response) => {
      setAccessToken(response.data.tokens.accessToken);
      return response.data;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const canRefresh =
      error.response?.status === 401 &&
      request &&
      !request._retry &&
      !NO_REFRESH_PATHS.includes(request.url);

    if (!canRefresh) throw toApiError(error);

    request._retry = true;
    try {
      await refreshSession();
    } catch (refreshError) {
      const apiError = toApiError(refreshError);
      // Only a rejected token ends the session. A network blip doesn't.
      if (apiError.status === 401) {
        clearAccessToken();
        notifySessionExpired();
      }
      throw apiError;
    }
    return apiClient(request);
  }
);
