import axios from 'axios';
import { ENV } from '@config/env';
import { getStoredToken } from '@auth/tokenUtils';
import { mockAdapter } from './mocks/mockAdapter';

/* ── AXIOS INSTANCE ───────────────────────────────────────────
   Shared instance with base URL, interceptors, and token injection.
   The refresh logic uses a callback registered at app startup
   to avoid circular dependency with AuthProvider.
──────────────────────────────────────────────────────────── */

const axiosInstance = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  ...(ENV.USE_MOCKS ? { adapter: mockAdapter } : {}),
});

// ── Refresh callback registry ─────────────────────────────
let _refreshTokenFn = null;
let _logoutFn = null;

export function registerAuthCallbacks({ refresh, logout }) {
  _refreshTokenFn = refresh;
  _logoutFn = logout;
}

// ── Request interceptor: inject Bearer token ─────────────
axiosInstance.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor: handle 401 with token refresh ──
let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(token)
  );
  failedQueue = [];
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue subsequent requests while refresh is in-flight
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return axiosInstance(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await _refreshTokenFn?.();
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        _logoutFn?.();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
