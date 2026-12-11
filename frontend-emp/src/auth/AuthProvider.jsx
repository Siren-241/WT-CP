import { useReducer, useEffect, useCallback } from 'react';
import { AuthContext } from './AuthContext';
import { authReducer, initialAuthState, AUTH_ACTIONS } from './authReducer';
import {
  getStoredToken,
  getStoredRefreshToken,
  setStoredToken,
  setStoredRefreshToken,
  clearStoredTokens,
  isTokenExpired,
  extractUser,
} from './tokenUtils';
import authService from '@api/authService';
import { clearLocalEmployeeCache } from '@api/attendanceService';
import { registerAuthCallbacks } from '@api/axiosInstance';

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialAuthState);

  const logout = useCallback(async () => {
    const code = state.user?.employeeCode;
    try {
      await authService.logout();
    } finally {
      clearStoredTokens();
      clearLocalEmployeeCache(code);
      dispatch({ type: AUTH_ACTIONS.LOGOUT });
    }
  }, [state.user?.employeeCode]);

  const refreshAccessToken = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) throw new Error('No refresh token available');
    const { accessToken, refreshToken: newRefresh } = await authService.refreshToken(refreshToken);
    setStoredToken(accessToken);
    if (newRefresh) setStoredRefreshToken(newRefresh);
    dispatch({ type: AUTH_ACTIONS.REFRESH, payload: { accessToken } });
    return accessToken;
  }, []);

  useEffect(() => {
    registerAuthCallbacks({ refresh: refreshAccessToken, logout });
  }, [refreshAccessToken, logout]);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      let token = getStoredToken();

      if (!token) {
        if (!cancelled) dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        return;
      }

      if (isTokenExpired(token)) {
        const refreshToken = getStoredRefreshToken();
        if (!refreshToken) {
          clearStoredTokens();
          if (!cancelled) dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
          return;
        }
        try {
          const refreshed = await authService.refreshToken(refreshToken);
          token = refreshed.accessToken;
          setStoredToken(token);
          if (refreshed.refreshToken) setStoredRefreshToken(refreshed.refreshToken);
        } catch {
          clearStoredTokens();
          if (!cancelled) dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
          return;
        }
      }

      const tokenUser = extractUser(token);
      if (!cancelled) {
        dispatch({ type: AUTH_ACTIONS.LOGIN, payload: { user: tokenUser, accessToken: token } });
      }

      try {
        const freshUser = await authService.getCurrentUser();
        if (!cancelled && freshUser?.employeeCode) {
          dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: freshUser });
        }
      } catch {
        // Keep token-decoded user if /auth/me fails transiently
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const { accessToken, refreshToken, user } = await authService.login(credentials);
    setStoredToken(accessToken);
    if (refreshToken) setStoredRefreshToken(refreshToken);
    dispatch({ type: AUTH_ACTIONS.LOGIN, payload: { user, accessToken } });

    try {
      const fullUser = await authService.getCurrentUser();
      if (fullUser?.employeeCode) {
        dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: fullUser });
        return fullUser;
      }
    } catch {
      // Non-blocking enrichment
    }
    return user;
  }, []);

  const value = {
    user: state.user,
    role: state.user?.role ?? null,
    accessToken: state.accessToken,
    isAuthenticated: state.isAuthenticated,
    isLoading: state.isLoading,
    login,
    logout,
    refreshAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
