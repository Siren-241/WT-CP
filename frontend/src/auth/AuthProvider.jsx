import { createContext, useReducer, useEffect, useCallback } from 'react';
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

/* ── AUTH CONTEXT ────────────────────────────────────────────
   Exported so useAuth.js can consume it.
──────────────────────────────────────────────────────────── */
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialAuthState);

  /* ── Bootstrap: restore session from localStorage on mount ── */
  useEffect(() => {
    async function restoreSession() {
      const token = getStoredToken();

      if (!token) {
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        return;
      }

      if (!isTokenExpired(token)) {
        try {
          const currentUser = await authService.getCurrentUser();
          const employeeCode = currentUser.employeeCode
            || currentUser.employee_code
            || currentUser.id;
          const user = {
            id: employeeCode,
            employeeCode,
            name: currentUser.name
              || [currentUser.firstName || currentUser.first_name, currentUser.lastName || currentUser.last_name]
                .filter(Boolean)
                .join(' ')
              || employeeCode,
            email: currentUser.email,
            role: currentUser.role,
            departmentCode: currentUser.departmentCode || currentUser.department_code,
          };
          dispatch({ type: AUTH_ACTIONS.LOGIN, payload: { user, accessToken: token } });
        } catch {
          clearStoredTokens();
          dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        }
        return;
      }

      // Token expired — try refresh
      const refreshToken = getStoredRefreshToken();
      if (!refreshToken) {
        clearStoredTokens();
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        return;
      }

      try {
        const { accessToken, refreshToken: newRefresh } = await authService.refreshToken(refreshToken);
        setStoredToken(accessToken);
        setStoredRefreshToken(newRefresh);
        const user = extractUser(accessToken);
        dispatch({ type: AUTH_ACTIONS.LOGIN, payload: { user, accessToken } });
      } catch {
        clearStoredTokens();
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
      }
    }

    restoreSession();
  }, []);

  /* ── login ───────────────────────────────────────────────── */
  const login = useCallback(async (credentials) => {
    const { accessToken, refreshToken, user } = await authService.login(credentials);
    setStoredToken(accessToken);
    setStoredRefreshToken(refreshToken);
    dispatch({ type: AUTH_ACTIONS.LOGIN, payload: { user, accessToken } });
    return user;
  }, []);

  /* ── logout ──────────────────────────────────────────────── */
  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearStoredTokens();
      dispatch({ type: AUTH_ACTIONS.LOGOUT });
    }
  }, []);

  /* ── refreshAccessToken (called by Axios interceptor) ─────── */
  const refreshAccessToken = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) throw new Error('No refresh token');
    const { accessToken, refreshToken: newRefresh } = await authService.refreshToken(refreshToken);
    setStoredToken(accessToken);
    setStoredRefreshToken(newRefresh);
    dispatch({ type: AUTH_ACTIONS.REFRESH, payload: { accessToken } });
    return accessToken;
  }, []);

  const value = {
    user:               state.user,
    role:               state.user?.role ?? null,
    accessToken:        state.accessToken,
    isAuthenticated:    state.isAuthenticated,
    isLoading:          state.isLoading,
    login,
    logout,
    refreshAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
