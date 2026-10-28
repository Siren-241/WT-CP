/* ── ENV WRAPPERS ─────────────────────────────────────────────
   Typed, named accessors for Vite environment variables.
   Fail fast in dev if a required variable is missing.
──────────────────────────────────────────────────────────── */

function requireEnv(key) {
  const value = import.meta.env[key];
  if (!value) {
    throw new Error(`[env] Missing required environment variable: ${key}`);
  }
  return value;
}

export const ENV = {
  API_BASE_URL:      requireEnv('VITE_API_BASE_URL'),
  APP_NAME:          import.meta.env.VITE_APP_NAME ?? 'HR Dashboard',
  TOKEN_KEY:         import.meta.env.VITE_TOKEN_KEY ?? 'hr_access_token',
  REFRESH_TOKEN_KEY: import.meta.env.VITE_REFRESH_TOKEN_KEY ?? 'hr_refresh_token',
  USE_MOCKS:         import.meta.env.VITE_USE_MOCKS === undefined ? true : import.meta.env.VITE_USE_MOCKS === 'true',
  IS_DEV:            import.meta.env.DEV,
  IS_PROD:           import.meta.env.PROD,
};
