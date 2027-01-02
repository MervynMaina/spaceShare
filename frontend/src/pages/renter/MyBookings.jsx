import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import RenterLayout from '../../layout/RenterLayout';
import { downloadCsvFallback, downloadFile } from '../../utils/download';
import { formatDateDDMMYYYY, toLocalDateKey } from '../../utils/formatters';
import BookingsTable from './BookingsTable';

const getId = (val) => (typeof val === 'object' ? val?._id : val);

const mapBookingsToCsvRows = (rows) =>
    rows.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Date: formatDateDDMMYYYY(b.bookingDate, ''),
        Slot: `${b.startTime || ''}–${b.endTime || ''}`,
        AmountPaid_KES: Number(b.amountPaid || 0),
        Total_KES: Number(b.totalAmount || 0),
        Status: b.status || '',
    }));

const MyBookings = () => {
    const { user } = useAuth();
    const { toast, confirm, prompt } = useToast();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [phone, setPhone] = useState('2547');
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);

    const loadBookings = useCallback(async () => {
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
            toast.error(err.response?.data?.message || 'Failed to load bookings');
        } finally {
            setLoading(false);
        }
    }, [toast, user?._id]);

    useEffect(() => {
        loadBookings();
    }, [loadBookings]);

    const handleCancel = async (id) => {
        const reason = prompt
            ? await prompt({
                title: 'Cancel Booking',
                message: 'Provide a reason for cancellation:',
                defaultValue: 'Change of plans',
                confirmText: 'Cancel Booking',
            })
            : window.prompt('Reason for cancellation:', 'Change of plans');
        if (reason === null) return;

        const accepted = await confirm({
            title: 'Confirm Cancellation',
            message: 'Are you sure you want to cancel this booking?',
            confirmText: 'Yes, Cancel',
            variant: 'danger',
        });
        if (!accepted) return;

        try {
            await api.patch(`/bookings/${id}/cancel`, { reason });
            toast.success('Booking cancelled.');
            loadBookings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Cancel failed');
        }
    };

    const handlePay = async (bookingId) => {
        const inputPhone = prompt
            ? await prompt({
                title: 'M-Pesa STK Push',
                message: 'Enter your M-Pesa number (2547XXXXXXXX):',
                defaultValue: phone,
                placeholder: '2547XXXXXXXX',
                confirmText: 'Send Prompt',
            })
            : window.prompt('M-Pesa number (2547XXXXXXXX):', phone);
        if (!inputPhone) return;
        setPhone(inputPhone);
        try {
            const { data } = await api.post('/payments/stk-push', {
                bookingId,
                phoneNumber: inputPhone,
            });
            toast.info(data.message || 'STK Push sent. Check your phone.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Payment initiation failed');
        }
    };

    const handleReceipt = async (booking) => {
        setDownloadingId(booking._id);
        try {
            await downloadFile(
                `/reports/bookings/${booking._id}/receipt`,
                `SpaceShare-Receipt-${booking.referenceCode}.pdf`
            );
            toast.success(`Downloaded receipt for ${booking.referenceCode}.`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not download receipt PDF');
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
            toast.success(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const handleExportCsv = (rows, label) => {
        const today = toLocalDateKey(new Date());
        const slug = label.toLowerCase().includes('past') ? 'Past' : 'Upcoming';
        downloadCsvFallback(
            mapBookingsToCsvRows(rows),
            `SpaceShare-My_Bookings-${slug}-${today}.csv`
        );
        toast.success(`Exported ${label.toLowerCase()} CSV.`);
    };

    const today = new Date().setHours(0, 0, 0, 0);
    const upcoming = bookings.filter((b) => new Date(b.bookingDate).getTime() >= today);
    const past = bookings.filter((b) => new Date(b.bookingDate).getTime() < today);

    return (
        <RenterLayout
            title="My Bookings"
            actions={
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={loadBookings}
                >
                    Refresh
                </button>
            }
        >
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
        </RenterLayout>
    );
};

export default MyBookings;