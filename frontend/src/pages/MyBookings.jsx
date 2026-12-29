import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { downloadFile } from '../utils/download';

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

const MyBookings = () => {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [phone, setPhone] = useState('2547');
    const [downloadingId, setDownloadingId] = useState(null);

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

    const today = new Date().setHours(0, 0, 0, 0);
    const upcoming = bookings.filter((b) => new Date(b.bookingDate).getTime() >= today);
    const past = bookings.filter((b) => new Date(b.bookingDate).getTime() < today);

    const renderTable = (rows, label) => (
        <div className="mb-4">
            <h5 className="fw-semibold mb-3">
                {label} ({rows.length})
            </h5>
            {rows.length === 0 ? (
                <div className="alert alert-light border text-muted">
                    No {label.toLowerCase()} yet.
                </div>
            ) : (
                <div className="table-responsive shadow-sm rounded border">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light">
                            <tr>
                                <th>Ref</th>
                                <th>Venue</th>
                                <th>Date & Time</th>
                                <th>Paid / Total</th>
                                <th>Status</th>
                                <th className="text-end">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((b) => (
                                <tr key={b._id}>
                                    <td className="fw-semibold small">{b.referenceCode}</td>
                                    <td>{b.venueId?.title || 'Venue'}</td>
                                    <td className="small">
                                        {new Date(b.bookingDate).toLocaleDateString()} <br />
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
                                        <div className="d-flex justify-content-end gap-2">
                                            <button
                                                className="btn btn-outline-primary btn-sm"
                                                onClick={() => handleReceipt(b)}
                                                disabled={downloadingId === b._id}
                                            >
                                                {downloadingId === b._id ? 'PDF...' : 'Receipt PDF'}
                                            </button>
                                            {b.status === 'pending_payment' && (
                                                <button
                                                    className="btn btn-success btn-sm"
                                                    onClick={() => handlePay(b._id)}
                                                >
                                                    Pay M-Pesa
                                                </button>
                                            )}
                                            {b.status !== 'cancelled' && (
                                                <button
                                                    className="btn btn-outline-danger btn-sm"
                                                    onClick={() => handleCancel(b._id)}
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
            )}
        </div>
    );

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
                    {renderTable(upcoming, 'Upcoming Bookings')}
                    {renderTable(past, 'Past Bookings')}
                </>
            )}
        </div>
    );
};

export default MyBookings;