/* ── AUTH REDUCER ────────────────────────────────────────────
   Pure reducer — no side effects, no API calls.
   All session state transitions live here.
──────────────────────────────────────────────────────────── */

export const AUTH_ACTIONS = {
  LOGIN:   'AUTH_LOGIN',
  LOGOUT:  'AUTH_LOGOUT',
  REFRESH: 'AUTH_REFRESH',
  SET_LOADING: 'AUTH_SET_LOADING',
};

export const initialAuthState = {
  user:            null,   // { id, name, email, role }
  accessToken:     null,
  isAuthenticated: false,
  isLoading:       true,   // true on mount while reading stored token
};

export function authReducer(state, action) {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN:
      return {
        ...state,
        user:            action.payload.user,
        accessToken:     action.payload.accessToken,
        isAuthenticated: true,
        isLoading:       false,
      };

    case AUTH_ACTIONS.LOGOUT:
      return {
        ...initialAuthState,
        isLoading: false,
      };

    case AUTH_ACTIONS.REFRESH:
      return {
        ...state,
        accessToken: action.payload.accessToken,
      };

    case AUTH_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload,
      };

    default:
      return state;
  }
}
