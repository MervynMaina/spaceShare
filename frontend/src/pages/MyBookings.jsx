import { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { downloadCsvFallback, downloadFile } from '../utils/download';

const statusBadge = (status) => {
    const map = {
        confirmed: 'success',
        pending_payment: 'warning text-dark',
        cancelled: 'danger',
        expired: 'secondary',
    };
    return map[status] || 'secondary';
};

const getId = (val) => (typeof val === 'object' ? val?._id : val);

const formatDateDDMMYYYY = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB');
};

const mapBookingsToCsvRows = (rows) =>
    rows.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Date: formatDateDDMMYYYY(b.bookingDate),
        Slot: `${b.startTime || ''}–${b.endTime || ''}`,
        AmountPaid_KES: Number(b.amountPaid || 0),
        Total_KES: Number(b.totalAmount || 0),
        Status: b.status || '',
    }));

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
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);

    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));

    useEffect(() => {
        setPage(1);
    }, [rows.length, pageSize]);

    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [page, totalPages]);

    const paginatedRows = useMemo(() => {
        const start = (page - 1) * pageSize;
        return rows.slice(start, start + pageSize);
    }, [rows, page, pageSize]);

    const showingStart = rows.length === 0 ? 0 : (page - 1) * pageSize + 1;
    const showingEnd = Math.min(rows.length, page * pageSize);

    return (
        <div className="mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="fw-semibold mb-0">
                    {label} ({rows.length})
                </h5>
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
                                {paginatedRows.map((b) => (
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
                                            KES {b.amountPaid || 0} / {b.totalAmount}
                                        </td>
                                        <td>
                                            <span className={`badge bg-${statusBadge(b.status)}`}>
                                                {b.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="text-end">
                                            <div className="d-flex justify-content-end flex-wrap gap-2">
                                                <button
                                                    className="btn btn-outline-primary btn-sm"
                                                    onClick={() => onReceipt(b)}
                                                    disabled={downloadingId === b._id}
                                                >
                                                    {downloadingId === b._id
                                                        ? 'PDF...'
                                                        : 'Receipt PDF'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-secondary btn-sm"
                                                    onClick={() => onEmailReceipt(b)}
                                                    disabled={emailingId === b._id}
                                                >
                                                    {emailingId === b._id
                                                        ? 'Sending...'
                                                        : 'Email Receipt'}
                                                </button>
                                                {b.status === 'pending_payment' && (
                                                    <button
                                                        className="btn btn-success btn-sm"
                                                        onClick={() => onPay(b._id)}
                                                    >
                                                        Pay M-Pesa
                                                    </button>
                                                )}
                                                {b.status !== 'cancelled' && (
                                                    <button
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

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
                        <div className="d-flex align-items-center gap-2">
                            <span>
                                Showing {showingStart}–{showingEnd} of {rows.length}
                            </span>
                            <select
                                className="form-select form-select-sm"
                                style={{ width: 'auto' }}
                                aria-label={`${label} rows per page`}
                                value={pageSize}
                                onChange={(e) => setPageSize(Number(e.target.value))}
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
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                            >
                                Prev
                            </button>
                            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                                <button
                                    key={num}
                                    type="button"
                                    className={`btn btn-sm ${num === page ? 'btn-dark' : 'btn-outline-secondary'
                                        }`}
                                    onClick={() => setPage(num)}
                                >
                                    {num}
                                </button>
                            ))}
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

const MyBookings = () => {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [phone, setPhone] = useState('2547');
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);

    const loadBookings = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/bookings/mine');
            const list = data.bookings || [];
            const mine =
                user?._id && list.some((b) => b.renterId)
                    ? list.filter((b) => String(getId(b.renterId)) === String(user._id))
                    : list;
            setBookings(mine);
        } catch (err) {
            setMessage(err.response?.data?.message || 'Failed to load bookings');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBookings();
    }, [user?._id]);

    const handleCancel = async (id) => {
        const reason = window.prompt('Reason for cancellation:', 'Change of plans');
        if (reason === null) return;
        try {
            await api.patch(`/bookings/${id}/cancel`, { reason });
            setMessage('Booking cancelled.');
            loadBookings();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Cancel failed');
        }
    };

    const handlePay = async (bookingId) => {
        const inputPhone = window.prompt('M-Pesa number (2547XXXXXXXX):', phone);
        if (!inputPhone) return;
        setPhone(inputPhone);
        try {
            const { data } = await api.post('/payments/stk-push', {
                bookingId,
                phoneNumber: inputPhone,
            });
            setMessage(data.message || 'STK Push sent. Check your phone.');
        } catch (err) {
            setMessage(err.response?.data?.message || 'Payment initiation failed');
        }
    };

    const handleReceipt = async (booking) => {
        setDownloadingId(booking._id);
        try {
            await downloadFile(
                `/reports/bookings/${booking._id}/receipt`,
                `SpaceShare-Receipt-${booking.referenceCode}.pdf`
            );
        } catch (err) {
            setMessage(err.response?.data?.message || 'Could not download receipt PDF');
        } finally {
            setDownloadingId(null);
        }
    };

    const handleEmailReceipt = async (booking) => {
        setEmailingId(booking._id);
        try {
            const { data } = await api.post(`/reports/bookings/${booking._id}/receipt/email`, {
                email: user?.email,
            });
            setMessage(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            setMessage(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const handleExportCsv = (rows, label) => {
        const today = new Date().toISOString().split('T')[0];
        const slug = label.toLowerCase().includes('past') ? 'Past' : 'Upcoming';
        downloadCsvFallback(
            mapBookingsToCsvRows(rows),
            `SpaceShare-My_Bookings-${slug}-${today}.csv`
        );
        setMessage(`Exported ${label.toLowerCase()} CSV.`);
    };

    const today = new Date().setHours(0, 0, 0, 0);
    const upcoming = bookings.filter((b) => new Date(b.bookingDate).getTime() >= today);
    const past = bookings.filter((b) => new Date(b.bookingDate).getTime() < today);

    return (
        <div className="container py-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h3 className="fw-bold mb-0">My Bookings</h3>
                <button className="btn btn-outline-secondary btn-sm" onClick={loadBookings}>
                    Refresh
                </button>
            </div>
            {message && (
                <div className="alert alert-info alert-dismissible py-2">
                    {message}
                    <button className="btn-close" onClick={() => setMessage('')} />
                </div>
            )}
            {loading ? (
                <div className="text-muted">Loading bookings...</div>
            ) : (
                <>
                    <BookingsTable
                        rows={upcoming}
                        label="Upcoming Bookings"
                        downloadingId={downloadingId}
                        emailingId={emailingId}
                        onReceipt={handleReceipt}
                        onEmailReceipt={handleEmailReceipt}
                        onPay={handlePay}
                        onCancel={handleCancel}
                        onExportCsv={handleExportCsv}
                    />
                    <BookingsTable
                        rows={past}
                        label="Past Bookings"
                        downloadingId={downloadingId}
                        emailingId={emailingId}
                        onReceipt={handleReceipt}
                        onEmailReceipt={handleEmailReceipt}
                        onPay={handlePay}
                        onCancel={handleCancel}
                        onExportCsv={handleExportCsv}
                    />
                </>
            )}
        </div>
    );
};

export default MyBookings;