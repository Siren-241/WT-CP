import './TablePagination.css';

/**
 * TablePagination — page navigation controls.
 */
export default function TablePagination({ page, totalPages, total, limit, onPageChange, onLimitChange }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to   = Math.min(page * limit, total);

  return (
    <div className="tpag">
      <p className="tpag__info">
        Showing <strong>{from}–{to}</strong> of <strong>{total}</strong> results
      </p>
      <div className="tpag__controls">
        <select
          className="tpag__limit"
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          aria-label="Rows per page"
          id="page-limit-select"
        >
          {[10, 25, 50, 100].map((n) => (
            <option key={n} value={n}>{n} / page</option>
          ))}
        </select>
        <button id="prev-page-btn" className="tpag__btn" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          ←
        </button>
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
          return (
            <button
              key={p}
              id={`page-btn-${p}`}
              className={`tpag__btn tpag__page ${p === page ? 'tpag__page--active' : ''}`}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          );
        })}
        <button id="next-page-btn" className="tpag__btn" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          →
        </button>
      </div>
    </div>
  );
}
