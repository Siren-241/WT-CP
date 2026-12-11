import axios from 'axios';
import { ENV } from '@config/env';
import { getStoredToken } from '@auth/tokenUtils';
import demoMockAdapter from './demoMockAdapter';

const axiosInstance = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15_000,
  adapter: ENV.DEMO_MODE ? demoMockAdapter : undefined,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let _refreshTokenFn = null;
let _logoutFn = null;

export function registerAuthCallbacks({ refresh, logout }) {
  _refreshTokenFn = refresh;
  _logoutFn = logout;
}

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
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      if (isRefreshing) {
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
        if (!newToken) throw new Error('Unable to refresh session');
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
