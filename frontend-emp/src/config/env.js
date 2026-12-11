/* ==========================================================================
   ENV & APP CONFIGURATION
   ========================================================================== */
export const ENV = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  APP_NAME: import.meta.env.VITE_APP_NAME || 'Factory Employee Portal',
  HR_PORTAL_URL: import.meta.env.VITE_HR_PORTAL_URL || 'http://localhost:3000',
  TOKEN_KEY: import.meta.env.VITE_TOKEN_KEY || 'emp_access_token',
  REFRESH_TOKEN_KEY: import.meta.env.VITE_REFRESH_TOKEN_KEY || 'emp_refresh_token',
  DEMO_MODE: import.meta.env.VITE_DEMO_MODE === 'true',
};
