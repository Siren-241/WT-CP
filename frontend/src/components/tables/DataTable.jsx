import Spinner from '@components/feedback/Spinner';
import './DataTable.css';

/**
 * DataTable — generic sortable, paginated table.
 * @param {object[]} columns  - [{ key, label, render?, sortable?, width? }]
 * @param {object[]} data     - Array of row objects
 * @param {boolean}  isLoading
 * @param {string}   rowKey   - key field for React key prop (default 'id')
 * @param {Function} onRowClick
 */
export default function DataTable({
  columns = [],
  data = [],
  isLoading = false,
  rowKey = 'id',
  onRowClick,
  sortKey, sortDir, onSort,
  emptyMessage = 'No records found',
}) {

  function renderSortIcon(col) {
    if (!col.sortable) return null;
    if (sortKey !== col.key) return <span className="dt-sort-icon dt-sort-icon--idle">⇅</span>;
    return <span className="dt-sort-icon dt-sort-icon--active">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  }

  if (isLoading) {
    return (
      <div className="dt-loading">
        <Spinner size="md" />
        <p>Loading data…</p>
      </div>
    );
  }

  return (
    <div className="dt-wrapper">
      <table className="dt" role="grid">
        <thead className="dt__head">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={`dt__th ${col.sortable ? 'dt__th--sortable' : ''}`}
                style={{ width: col.width }}
                onClick={() => col.sortable && onSort?.(col.key)}
                aria-sort={sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                {col.label}
                {renderSortIcon(col)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="dt__body">
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="dt__empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={row[rowKey]}
                className={`dt__row ${onRowClick ? 'dt__row--clickable' : ''}`}
                onClick={() => onRowClick?.(row)}
              >
                {columns.map((col) => (
                  <td key={col.key} className="dt__td">
                    {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
