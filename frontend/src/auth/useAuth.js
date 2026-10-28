import { useContext } from 'react';
import { AuthContext } from './AuthProvider';

/* ── useAuth ─────────────────────────────────────────────────
   Convenience hook — throws if used outside <AuthProvider>.
   Exposes: { user, role, accessToken, isAuthenticated,
              isLoading, login, logout, refreshAccessToken }
──────────────────────────────────────────────────────────── */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return context;
}
