import { useMemo } from 'react';
import ExportToolbarNote from '../../components/ExportToolbarNote';
import PaginationBar from '../../components/PaginationBar';
import ReceiptActions from '../../components/ReceiptActions';
import { usePagination } from '../../hook/usePagination';
import { formatDateDDMMYYYY } from '../../utils/formatters';

const statusBadge = (status) => {
    const map = {
        confirmed: 'success',
        pending_payment: 'warning text-dark',
        cancelled: 'danger',
        expired: 'secondary',
    };
    return map[status] || 'secondary';
};

const BookingsTable = ({
    rows,
    label,
    downloadingId,
    emailingId,
    onReceipt,
    onEmailReceipt,
    onPay,
    onCancel,
    onExportCsv,
}) => {
    const { page, setPage, pageSize, setPageSize, totalPages, paginatedItems } = usePagination(
        rows,
        5,
        rows.length
    );

    const ledgerTotals = useMemo(
        () =>
            rows.reduce(
                (acc, b) => {
                    acc.total += Number(b.totalAmount || 0);
                    acc.paid += Number(b.amountPaid || 0);
                    return acc;
                },
                { total: 0, paid: 0 }
            ),
        [rows]
    );

    return (
        <div className="mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h5 className="fw-semibold mb-0">
                        {label} ({rows.length})
                    </h5>
                    <ExportToolbarNote
                        paidTotal={rows.length ? ledgerTotals.paid : undefined}
                        totalAmount={rows.length ? ledgerTotals.total : undefined}
                    />
                </div>
                {rows.length > 0 && (
                    <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={() => onExportCsv(rows, label)}
                    >
                        Export CSV
                    </button>
                )}
            </div>

            {rows.length === 0 ? (
                <div className="alert alert-light border text-muted">
                    No {label.toLowerCase()} yet.
                </div>
            ) : (
                <>
                    <div
                        className="table-responsive shadow-sm rounded border"
                        style={{ maxHeight: '400px', overflowY: 'auto' }}
                    >
                        <table className="table table-hover align-middle mb-0 bg-white">
                            <thead className="table-light sticky-top">
                                <tr>
                                    <th>Ref</th>
                                    <th>Venue</th>
                                    <th>Date &amp; Time</th>
                                    <th>Paid / Total</th>
                                    <th>Status</th>
                                    <th className="text-end">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedItems.map((b) => (
                                    <tr key={b._id}>
                                        <td className="fw-semibold small">{b.referenceCode}</td>
                                        <td>{b.venueId?.title || 'Venue'}</td>
                                        <td className="small">
                                            {formatDateDDMMYYYY(b.bookingDate)} <br />
                                            <span className="text-muted">
                                                {b.startTime}–{b.endTime}
                                            </span>
                                        </td>
                                        <td className="small">
                                            KES {Number(b.amountPaid || 0).toLocaleString()} /{' '}
                                            {Number(b.totalAmount || 0).toLocaleString()}
                                        </td>
                                        <td>
                                            <span className={`badge bg-${statusBadge(b.status)}`}>
                                                {b.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="text-end">
                                            <div className="d-flex justify-content-end flex-wrap gap-2">
                                                <ReceiptActions
                                                    booking={b}
                                                    downloadingId={downloadingId}
                                                    emailingId={emailingId}
                                                    onDownload={onReceipt}
                                                    onEmail={onEmailReceipt}
                                                />
                                                {b.status === 'pending_payment' && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-success btn-sm"
                                                        onClick={() => onPay(b._id)}
                                                    >
                                                        Pay M-Pesa
                                                    </button>
                                                )}
                                                {b.status !== 'cancelled' && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-outline-danger btn-sm"
                                                        onClick={() => onCancel(b._id)}
                                                    >
                                                        Cancel
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <PaginationBar
                        page={page}
                        totalPages={totalPages}
                        totalItems={rows.length}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={setPageSize}
                    />
                </>
            )}
        </div>
    );
};

export default BookingsTable;