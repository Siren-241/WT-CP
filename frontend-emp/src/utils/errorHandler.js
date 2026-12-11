export function parseApiError(error) {
  if (error?.response) {
    const { data, status, statusText } = error.response;
    if (typeof data === 'string' && data.trim()) return data;
    if (data?.detail) return data.detail;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      return data.errors.join(', ');
    }
    return `Request failed (${status} ${statusText || ''})`.trim();
  }

  if (error?.request) {
    return 'Network error: could not reach the attendance server.';
  }

  return error?.message || 'An unexpected error occurred.';
}
