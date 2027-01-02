import { useMemo, useState } from 'react';
import { downloadCsvFallback, downloadFile } from '../utils/download';
import { formatDateDDMMYYYY, slugifyName, toLocalDateKey } from '../utils/formatters';

export const mapBookingsToCsvRows = (items = []) =>
    items.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Renter: b.renterId?.fullname || 'Renter',
        Date: formatDateDDMMYYYY(b.bookingDate, ''),
        Total_KES: Number(b.totalAmount || 0),
        AmountPaid_KES: Number(b.amountPaid || 0),
        Status: b.status || '',
    }));

export const useBookingsExport = ({ bookings = [], user, toast, scope = 'mine' }) => {
    const [exportRange, setExportRange] = useState({ startDate: '', endDate: '' });
    const [exporting, setExporting] = useState(false);

    const hasRange = Boolean(exportRange.startDate || exportRange.endDate);

    const filteredBookings = useMemo(() => {
        return bookings.filter((b) => {
            const key = toLocalDateKey(b.bookingDate);
            if (!key) return true;
            if (exportRange.startDate && key < exportRange.startDate) return false;
            if (exportRange.endDate && key > exportRange.endDate) return false;
            return true;
        });
    }, [bookings, exportRange.startDate, exportRange.endDate]);

    const ledgerTotals = useMemo(
        () =>
            filteredBookings.reduce(
                (acc, b) => {
                    acc.total += Number(b.totalAmount || 0);
                    acc.paid += Number(b.amountPaid || 0);
                    return acc;
                },
                { total: 0, paid: 0 }
            ),
        [filteredBookings]
    );

    const buildFileName = (ext) => {
        const hostSlug = slugifyName(user?.fullname) || 'Host';
        const suffix = user?._id ? `-${String(user._id).slice(-4)}` : '';
        const rangePart = hasRange
            ? `_${exportRange.startDate || 'start'}_to_${exportRange.endDate || 'end'}`
            : '';
        return `SpaceShare-My_Listings-${hostSlug}${suffix}${rangePart}-${toLocalDateKey(new Date())}.${ext}`;
    };

    const exportCsv = () => {
        if (filteredBookings.length === 0) return;
        downloadCsvFallback(mapBookingsToCsvRows(filteredBookings), buildFileName('csv'));
        toast.success('Exported bookings CSV.');
    };

    const exportExcel = async () => {
        if (
            exportRange.startDate &&
            exportRange.endDate &&
            exportRange.startDate > exportRange.endDate
        ) {
            toast.warning('Start date cannot be after end date.');
            return;
        }

        setExporting(true);
        try {
            const params = { scope, label: user?.fullname };
            if (exportRange.startDate) params.startDate = exportRange.startDate;
            if (exportRange.endDate) params.endDate = exportRange.endDate;

            await downloadFile('/reports/bookings/export', buildFileName('xlsx'), params);
            toast.success('Exported bookings Excel report.');
        } catch (err) {
            if (filteredBookings.length > 0) {
                downloadCsvFallback(mapBookingsToCsvRows(filteredBookings), buildFileName('csv'));
            }
            toast.warning(
                `${err.response?.data?.message || 'Excel export unavailable'} — downloaded CSV fallback instead.`
            );
        } finally {
            setExporting(false);
        }
    };

    return {
        exportRange,
        setExportRange,
        hasRange,
        filteredBookings,
        ledgerTotals,
        exporting,
        exportCsv,
        exportExcel,
    };
};