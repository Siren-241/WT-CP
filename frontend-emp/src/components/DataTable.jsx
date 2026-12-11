import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import Button from './Button';
import { Skeleton, EmptyState } from './FeedbackPrimitives';
import './primitives.css';

export default function DataTable({
  columns = [],
  data = [],
  rowKey = (row, idx) => row.id ?? row.sessionId ?? idx,
  loading = false,
  skeletonRows = 5,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or date range.',
  emptyIcon,
  emptyAction,
  pagination,
}) {
  return (
    <div className="panel">
      <div className="ui-table-scroll">
        <table className="ui-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={col.align === 'right' ? 'ui-table__num' : undefined}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, rIdx) => (
                <tr key={`skel-${rIdx}`}>
                  {columns.map((col) => (
                    <td key={col.key}>
                      <Skeleton height="16px" width={col.align === 'right' ? '64px' : '85%'} />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ padding: 0 }}>
                  <EmptyState
                    icon={emptyIcon}
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr key={rowKey(row, idx)}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.align === 'right' ? 'ui-table__num' : undefined}
                    >
                      {col.render ? col.render(row[col.key], row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalRecords > 0 && (
        <div className="ui-pagination">
          <span className="tabular-nums">
            Page {pagination.currentPage} of {Math.max(1, pagination.totalPages)} ({pagination.totalRecords} total)
          </span>
          <div className="ui-pagination__controls">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.currentPage <= 1 || loading}
              onClick={() => pagination.onPageChange(pagination.currentPage - 1)}
              aria-label="Previous page"
            >
              <CaretLeft size={16} /> Prev
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.currentPage >= pagination.totalPages || loading}
              onClick={() => pagination.onPageChange(pagination.currentPage + 1)}
              aria-label="Next page"
            >
              Next <CaretRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
