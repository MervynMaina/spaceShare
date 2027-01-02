import PaginationBar from '../../components/PaginationBar';
import { usePagination } from '../../hook/usePagination';
import { formatDateTimeDDMMYYYY } from '../../utils/formatters';

const TransactionsTab = ({
    transactions,
    searchQuery,
    txFilter,
    onFilterChange,
    onApplyFilter,
}) => {
    const { page, setPage, pageSize, setPageSize, totalPages, paginatedItems } = usePagination(
        transactions,
        10,
        searchQuery
    );

    return (
        <>
            <form onSubmit={onApplyFilter} className="row g-2 mb-3">
                <div className="col-md-3">
                    <select
                        className="form-select form-select-sm"
                        value={txFilter.status}
                        onChange={(e) => onFilterChange({ ...txFilter, status: e.target.value })}
                    >
                        <option value="">All Statuses</option>
                        <option value="completed">Completed</option>
                        <option value="pending">Pending</option>
                        <option value="failed">Failed</option>
                    </select>
                </div>
                <div className="col-md-3">
                    <input
                        type="date"
                        className="form-control form-control-sm"
                        value={txFilter.startDate}
                        onChange={(e) => onFilterChange({ ...txFilter, startDate: e.target.value })}
                    />
                </div>
                <div className="col-md-3">
                    <input
                        type="date"
                        className="form-control form-control-sm"
                        value={txFilter.endDate}
                        onChange={(e) => onFilterChange({ ...txFilter, endDate: e.target.value })}
                    />
                </div>
                <div className="col-md-3">
                    <button type="submit" className="btn btn-primary btn-sm w-100">
                        Apply Filter
                    </button>
                </div>
            </form>

            <div
                className="table-responsive shadow-sm rounded border"
                style={{ maxHeight: '460px', overflowY: 'auto' }}
            >
                <table className="table table-hover align-middle mb-0 bg-white">
                    <thead className="table-light sticky-top">
                        <tr>
                            <th>Receipt</th>
                            <th>Booking Ref</th>
                            <th>Phone</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedItems.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="text-center text-muted py-3">
                                    No matching transactions found.
                                </td>
                            </tr>
                        ) : (
                            paginatedItems.map((t) => (
                                <tr key={t._id}>
                                    <td className="small fw-semibold">
                                        {t.mpesaReceiptNumber || '—'}
                                    </td>
                                    <td className="small">{t.bookingId?.referenceCode || '—'}</td>
                                    <td className="small">{t.phoneNumber || '—'}</td>
                                    <td className="small">
                                        KES {Number(t.amount || 0).toLocaleString()}
                                    </td>
                                    <td>
                                        <span
                                            className={`badge bg-${t.status === 'completed'
                                                    ? 'success'
                                                    : t.status === 'failed'
                                                        ? 'danger'
                                                        : 'warning text-dark'
                                                }`}
                                        >
                                            {t.status}
                                        </span>
                                    </td>
                                    <td className="small">{formatDateTimeDDMMYYYY(t.createdAt)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            <PaginationBar
                page={page}
                totalPages={totalPages}
                totalItems={transactions.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
            />
        </>
    );
};

export default TransactionsTab;