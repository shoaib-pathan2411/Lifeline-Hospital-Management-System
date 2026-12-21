export default function Pagination({
  page,
  count,
  pageSize = 10,
  hasNext,
  hasPrev,
  onPageChange,
}) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;

  return (
    <div className="pagination-bar">
      <span className="text-muted">
        Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({count} total)
      </span>
      <div className="pagination-actions">
        <button
          type="button"
          className="btn-outline"
          disabled={!hasPrev}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn-outline"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}