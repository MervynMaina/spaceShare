import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import Booking from '../models/Booking.js';

const getId = (val) => (typeof val === 'object' ? val?._id?.toString() : val?.toString());

export const downloadBookingReceipt = async (req, res, next) => {
    try {
        const booking = await Booking.findById(req.params.id)
            .populate('venueId', 'title location category')
            .populate('renterId', 'fullname email phone')
            .populate('hostId', 'fullname email phone');

        if (!booking) {
            res.status(404);
            throw new Error('Booking not found');
        }

        const userId = req.user._id.toString();
        const isRenter = getId(booking.renterId) === userId;
        const isHost = getId(booking.hostId) === userId;
        const isAdmin = req.user.role === 'admin';

        if (!isRenter && !isHost && !isAdmin) {
            res.status(403);
            throw new Error('Not authorized to download this receipt');
        }

        const filename = `SpaceShare-Receipt-${booking.referenceCode}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        doc.pipe(res);

        // Header
        doc.fontSize(22).fillColor('#111827').text('SpaceShare', { align: 'left' });
        doc.fontSize(10).fillColor('#6b7280').text('Booking Payment Receipt', { align: 'left' });
        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#e5e7eb').stroke();
        doc.moveDown(1);

        // Receipt Meta
        doc.fontSize(11).fillColor('#111827');
        doc.text(`Reference Code: ${booking.referenceCode}`);
        doc.text(`Status: ${booking.status.replace('_', ' ').toUpperCase()}`);
        doc.text(`Issued On: ${new Date().toLocaleString()}`);
        doc.moveDown(1);

        // Venue Details
        doc.fontSize(13).fillColor('#111827').text('Venue Details', { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(11).fillColor('#374151');
        doc.text(`Venue: ${booking.venueId?.title || 'N/A'}`);
        doc.text(`Category: ${booking.venueId?.category || 'N/A'}`);
        doc.text(`Location: ${booking.venueId?.location || 'N/A'}`);
        doc.text(`Date: ${new Date(booking.bookingDate).toLocaleDateString()}`);
        doc.text(`Time Slot: ${booking.startTime} - ${booking.endTime} (${booking.bookingType})`);
        doc.moveDown(1);

        // Parties
        doc.fontSize(13).fillColor('#111827').text('Parties', { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(11).fillColor('#374151');
        doc.text(`Renter: ${booking.renterId?.fullname || 'N/A'} (${booking.renterId?.email || '—'})`);
        doc.text(`Host: ${booking.hostId?.fullname || 'N/A'} (${booking.hostId?.email || '—'})`);
        doc.moveDown(1);

        // Payment Summary
        doc.fontSize(13).fillColor('#111827').text('Payment Summary', { underline: true });
        doc.moveDown(0.3);
        const total = Number(booking.totalAmount || 0);
        const paid = Number(booking.amountPaid || 0);
        const balance = Math.max(0, total - paid);

        doc.fontSize(11).fillColor('#374151');
        doc.text(`Payment Type: ${booking.paymentType}`);
        doc.text(`Total Amount: KES ${total.toLocaleString()}`);
        doc.text(`Amount Paid: KES ${paid.toLocaleString()}`);
        doc.text(`Balance Due: KES ${balance.toLocaleString()}`);

        doc.moveDown(2);
        doc.fontSize(9)
            .fillColor('#9ca3af')
            .text('Thank you for using SpaceShare. This receipt is system-generated.', {
                align: 'center',
            });

        doc.end();
    } catch (error) {
        next(error);
    }
};

export const exportBookingsExcel = async (req, res, next) => {
    try {
        const { status, startDate, endDate } = req.query;
        const filter = {};

        // Hosts only export bookings on their own venues; admins export all
        if (req.user.role === 'host') {
            filter.hostId = req.user._id;
        }
        if (status) filter.status = status;
        if (startDate || endDate) {
            filter.bookingDate = {};
            if (startDate) filter.bookingDate.$gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                filter.bookingDate.$lte = end;
            }
        }

        const bookings = await Booking.find(filter)
            .populate('venueId', 'title category location')
            .populate('renterId', 'fullname email')
            .populate('hostId', 'fullname email')
            .sort({ createdAt: -1 });

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'SpaceShare';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('Bookings Report');
        sheet.columns = [
            { header: 'Reference', key: 'ref', width: 22 },
            { header: 'Venue', key: 'venue', width: 26 },
            { header: 'Location', key: 'location', width: 18 },
            { header: 'Renter', key: 'renter', width: 22 },
            { header: 'Host', key: 'host', width: 22 },
            { header: 'Date', key: 'date', width: 14 },
            { header: 'Slot', key: 'slot', width: 16 },
            { header: 'Type', key: 'type', width: 10 },
            { header: 'Total (KES)', key: 'total', width: 14 },
            { header: 'Paid (KES)', key: 'paid', width: 14 },
            { header: 'Status', key: 'status', width: 18 },
        ];

        // Style header row
        const headerRow = sheet.getRow(1);
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF1F2937' },
        };
        headerRow.alignment = { vertical: 'middle' };
        headerRow.height = 24;

        let totalSum = 0;
        let paidSum = 0;

        bookings.forEach((b) => {
            const total = Number(b.totalAmount || 0);
            const paid = Number(b.amountPaid || 0);
            totalSum += total;
            paidSum += paid;

            sheet.addRow({
                ref: b.referenceCode,
                venue: b.venueId?.title || 'N/A',
                location: b.venueId?.location || 'N/A',
                renter: b.renterId?.fullname || 'N/A',
                host: b.hostId?.fullname || 'N/A',
                date: new Date(b.bookingDate).toISOString().split('T')[0],
                slot: `${b.startTime}-${b.endTime}`,
                type: b.bookingType,
                total,
                paid,
                status: b.status,
            });
        });

        // Totals row
        const totalsRow = sheet.addRow({
            ref: 'TOTAL',
            total: totalSum,
            paid: paidSum,
        });
        totalsRow.font = { bold: true };

        sheet.getColumn('total').numFmt = '#,##0';
        sheet.getColumn('paid').numFmt = '#,##0';
        sheet.views = [{ state: 'frozen', ySplit: 1 }];

        const filename = `SpaceShare-Bookings-${new Date().toISOString().split('T')[0]}.xlsx`;
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        next(error);
    }
};