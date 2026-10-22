import { useState, useCallback } from 'react';

/**
 * Server-side pagination state manager.
 * @param {object} options - { initialPage, initialLimit }
 */
export function usePagination({ initialPage = 1, initialLimit = 10 } = {}) {
  const [page, setPage]         = useState(initialPage);
  const [limit, setLimit]       = useState(initialLimit);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]       = useState(0);

  const goToPage = useCallback((p) => setPage(Math.max(1, p)), []);
  const nextPage = useCallback(() => setPage((p) => Math.min(p + 1, totalPages)), [totalPages]);
  const prevPage = useCallback(() => setPage((p) => Math.max(p - 1, 1)), []);

  const updateMeta = useCallback(({ total: t, totalPages: tp }) => {
    setTotal(t);
    setTotalPages(tp);
  }, []);

  return { page, limit, total, totalPages, setLimit, goToPage, nextPage, prevPage, updateMeta };
}
