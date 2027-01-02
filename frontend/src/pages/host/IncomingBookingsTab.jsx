import ExportToolbarNote from '../../components/ExportToolbarNote';
import PaginationBar from '../../components/PaginationBar';
import ReceiptActions from '../../components/ReceiptActions';
import { useBookingsExport } from '../../hook/useBookingsExport';
import { usePagination } from '../../hook/usePagination';
import { formatDateDDMMYYYY } from '../../utils/formatters';

const IncomingBookingsTab = ({
    bookings,
    user,
    toast,
    downloadingId,
    emailingId,
    onDownloadReceipt,
    onEmailReceipt,
}) => {
    const {
        exportRange,
        setExportRange,
        hasRange,
        filteredBookings,
        ledgerTotals,
        exporting,
        exportCsv,
        exportExcel,
    } = useBookingsExport({ bookings, user, toast, scope: 'mine' });

    const resetKey = `${exportRange.startDate}|${exportRange.endDate}`;
    const { page, setPage, pageSize, setPageSize, totalPages, paginatedItems } = usePagination(
        filteredBookings,
        5,
        resetKey
    );

    return (
        <div className="mt-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h5 className="fw-bold mb-0">
                        Bookings on My Listings ({filteredBookings.length}
                        {hasRange ? ` of ${bookings.length}` : ''})
                    </h5>
                    <ExportToolbarNote
                        paidTotal={ledgerTotals.paid}
                        totalAmount={ledgerTotals.total}
                        startDate={exportRange.startDate}
                        endDate={exportRange.endDate}
                    />
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <input
                        type="date"
                        className="form-control form-control-sm"
                        style={{ width: 'auto' }}
                        aria-label="Export start date"
                        value={exportRange.startDate}
                        onChange={(e) =>
                            setExportRange((prev) => ({ ...prev, startDate: e.target.value }))
                        }
                    />
                    <input
                        type="date"
                        className="form-control form-control-sm"
                        style={{ width: 'auto' }}
                        aria-label="Export end date"
                        value={exportRange.endDate}
                        onChange={(e) =>
                            setExportRange((prev) => ({ ...prev, endDate: e.target.value }))
                        }
                    />
                    {hasRange && (
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => setExportRange({ startDate: '', endDate: '' })}
                        >
                            Clear
                        </button>
                    )}
                    <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={exportCsv}
                        disabled={filteredBookings.length === 0}
                    >
                        Export CSV
                    </button>
                    <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={exportExcel}
                        disabled={exporting || filteredBookings.length === 0}
                    >
                        {exporting ? 'Exporting...' : 'Export Excel'}
                    </button>
                </div>
            </div>

            <div
                className="table-responsive shadow-sm rounded border"
                style={{ maxHeight: '420px', overflowY: 'auto' }}
            >
                <table className="table table-hover align-middle mb-0 bg-white">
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
                        {paginatedItems.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="text-center text-muted py-3">
                                    {hasRange
                                        ? 'No bookings in the selected date range.'
                                        : 'No bookings on your listings yet.'}
                                </td>
                            </tr>
                        ) : (
                            paginatedItems.map((b) => (
                                <tr key={b._id}>
                                    <td className="small fw-semibold">{b.referenceCode}</td>
                                    <td>{b.venueId?.title || 'Venue'}</td>
                                    <td className="small">{b.renterId?.fullname || 'Renter'}</td>
                                    <td className="small">{formatDateDDMMYYYY(b.bookingDate)}</td>
                                    <td className="small">
                                        KES {Number(b.amountPaid || 0).toLocaleString()}
                                    </td>
                                    <td>
                                        <span className="badge bg-secondary">{b.status}</span>
                                    </td>
                                    <td className="text-end">
                                        <ReceiptActions
                                            booking={b}
                                            downloadingId={downloadingId}
                                            emailingId={emailingId}
                                            onDownload={onDownloadReceipt}
                                            onEmail={onEmailReceipt}
                                        />
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <PaginationBar
                page={page}
                totalPages={totalPages}
                totalItems={filteredBookings.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
            />
        </div>
    );
};

export default IncomingBookingsTab;