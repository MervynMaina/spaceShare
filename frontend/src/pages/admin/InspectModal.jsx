import { useEffect, useMemo, useState } from 'react';
import PaginationBar from '../../components/PaginationBar';
import ReceiptActions from '../../components/ReceiptActions';
import { formatDateDDMMYYYY } from '../../utils/formatters';

const bookingBadge = (status) => {
    const map = {
        confirmed: 'success',
        pending_payment: 'warning text-dark',
        cancelled: 'danger',
        expired: 'secondary',
    };
    return map[status] || 'secondary';
};

const InspectModal = ({
    inspect,
    bookings,
    loading,
    exporting,
    downloadingId,
    emailingId,
    onClose,
    onExportCsv,
    onExportExcel,
    onDownloadReceipt,
    onEmailReceipt,
}) => {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);

    useEffect(() => {
        setPage(1);
    }, [inspect]);

    useEffect(() => {
        if (!inspect) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [inspect, onClose]);

    const totals = useMemo(
        () =>
            bookings.reduce(
                (acc, b) => {
                    acc.total += Number(b.totalAmount || 0);
                    acc.paid += Number(b.amountPaid || 0);
                    return acc;
                },
                { total: 0, paid: 0 }
            ),
        [bookings]
    );

    if (!inspect) return null;

    const totalPages = Math.max(1, Math.ceil(bookings.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const paginated = bookings.slice((safePage - 1) * pageSize, safePage * pageSize);

    return (
        <div
            className="modal show d-block"
            tabIndex="-1"
            style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
            onClick={onClose}
        >
            <div
                className="modal-dialog modal-lg modal-dialog-scrollable"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-content">
                    <div className="modal-header">
                        <div>
                            <h5 className="modal-title fw-bold mb-0">{inspect.title}</h5>
                            <div className="small text-muted">
                                {inspect.subtitle}
                                {!loading && bookings.length > 0 && (
                                    <>
                                        {' '}
                                        · Paid: KES {totals.paid.toLocaleString()} / Total: KES{' '}
                                        {totals.total.toLocaleString()}
                                    </>
                                )}
                            </div>
                        </div>
                        <button type="button" className="btn-close" onClick={onClose} />
                    </div>
                    <div className="modal-body">
                        {loading ? (
                            <div className="text-muted py-3">Loading bookings...</div>
                        ) : bookings.length === 0 ? (
                            <div className="alert alert-light border text-muted mb-0">
                                No bookings found for this record.
                            </div>
                        ) : (
                            <>
                                <div
                                    className="table-responsive"
                                    style={{ maxHeight: '340px', overflowY: 'auto' }}
                                >
                                    <table className="table table-sm table-hover align-middle mb-0">
                                        <thead className="table-light sticky-top">
                                            <tr>
                                                <th>Ref</th>
                                                <th>Venue</th>
                                                <th>Renter</th>
                                                <th>Date</th>
                                                <th>Paid</th>
                                                <th>Status</th>
                                                <th className="text-end">Receipt</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paginated.map((b) => (
                                                <tr key={b._id}>
                                                    <td className="small fw-semibold">
                                                        {b.referenceCode}
                                                    </td>
                                                    <td className="small">
                                                        {b.venueId?.title || 'Venue'}
                                                    </td>
                                                    <td className="small">
                                                        {b.renterId?.fullname || 'Renter'}
                                                    </td>
                                                    <td className="small">
                                                        {formatDateDDMMYYYY(b.bookingDate)}
                                                    </td>
                                                    <td className="small">
                                                        KES {Number(b.amountPaid || 0).toLocaleString()}
                                                    </td>
                                                    <td>
                                                        <span
                                                            className={`badge bg-${bookingBadge(
                                                                b.status
                                                            )}`}
                                                        >
                                                            {b.status.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="text-end">
                                                        <ReceiptActions
                                                            booking={b}
                                                            compact
                                                            downloadingId={downloadingId}
                                                            emailingId={emailingId}
                                                            onDownload={onDownloadReceipt}
                                                            onEmail={onEmailReceipt}
                                                        />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <PaginationBar
                                    page={safePage}
                                    totalPages={totalPages}
                                    totalItems={bookings.length}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={(size) => {
                                        setPageSize(size);
                                        setPage(1);
                                    }}
                                />
                            </>
                        )}
                    </div>
                    <div className="modal-footer">
                        <button
                            type="button"
                            className="btn btn-outline-success btn-sm"
                            onClick={onExportCsv}
                            disabled={bookings.length === 0}
                        >
                            Export CSV
                        </button>
                        <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={onExportExcel}
                            disabled={exporting || bookings.length === 0}
                        >
                            {exporting ? 'Exporting...' : 'Download Scoped Report (.xlsx)'}
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InspectModal;