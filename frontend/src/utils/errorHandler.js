/**
 * Parse an Axios error into a user-friendly message string.
 * Priority: server message → HTTP status text → generic fallback
 * @param {import('axios').AxiosError} error
 * @returns {string}
 */
export function parseApiError(error) {
  if (error?.response) {
    const { data, status, statusText } = error.response;
    // Django REST / Express style error bodies
    if (typeof data === 'string') return data;
    if (data?.detail)  return data.detail;
    if (data?.message) return data.message;
    if (data?.error)   return data.error;
    if (Array.isArray(data?.errors)) return data.errors.join(', ');
    return `Error ${status}: ${statusText}`;
  }

  if (error?.request) {
    return 'Network error — please check your connection and try again.';
  }

  return error?.message ?? 'An unexpected error occurred.';
}
