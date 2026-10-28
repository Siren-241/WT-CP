import { useState, useEffect, useCallback, useRef } from 'react';
import { parseApiError } from '@utils/errorHandler';

/**
 * Generic data-fetching hook.
 * @param {Function} fetchFn  - Async function that returns data
 * @param {any[]} deps        - Dependency array to re-trigger the fetch
 * @param {object} options    - { immediate: bool, initialData: any }
 */
export function useFetch(fetchFn, deps = [], { immediate = true, initialData = null } = {}) {
  const [data, setData]       = useState(initialData);
  const [isLoading, setIsLoading] = useState(immediate);
  const [error, setError]     = useState(null);
  const abortRef              = useRef(null);

  const execute = useCallback(async (...args) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchFn(...args);
      setData(result);
      return result;
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(parseApiError(err));
      }
    } finally {
      setIsLoading(false);
    }
  }, deps);

  useEffect(() => {
    if (immediate) execute();
    return () => abortRef.current?.abort();
  }, [execute]);

  return { data, isLoading, error, refetch: execute };
}
