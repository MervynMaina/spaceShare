const PaginationBar = ({
    page,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
    onPageSizeChange,
}) => {
    const showingStart = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
    const showingEnd = Math.min(totalItems, page * pageSize);

    return (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
            <div className="d-flex align-items-center gap-2">
                <span>
                    Showing {showingStart}–{showingEnd} of {totalItems}
                </span>
                <select
                    className="form-select form-select-sm"
                    style={{ width: 'auto' }}
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                >
                    <option value={5}>5 / page</option>
                    <option value={10}>10 / page</option>
                    <option value={25}>25 / page</option>
                </select>
            </div>

            <div className="d-flex align-items-center gap-1">
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                >
                    Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                        key={num}
                        type="button"
                        className={`btn btn-sm ${num === page ? 'btn-dark' : 'btn-outline-secondary'
                            }`}
                        onClick={() => onPageChange(num)}
                    >
                        {num}
                    </button>
                ))}
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                >
                    Next
                </button>
            </div>
        </div>
    );
};

export default PaginationBar;