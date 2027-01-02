import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';
import Booking from '../models/Booking.js';

let transporter;

const getTransporter = () => {
    if (transporter) return transporter;

    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
        return null;
    }

    transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT || 587),
        secure: SMTP_SECURE === 'true',
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS,
        },
    });

    return transporter;
};

const statusColor = (status) => {
    if (status === 'confirmed') return '#15803d';
    if (status === 'pending_payment') return '#b45309';
    if (status === 'cancelled') return '#b91c1c';
    return '#374151';
};

export const generateReceiptPdfBuffer = (booking) =>
    new Promise((resolve, reject) => {
        const chunks = [];
        const doc = new PDFDocument({ margin: 50, size: 'A4' });

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.fontSize(22).fillColor('#111827').text('SpaceShare', { align: 'left' });
        doc.fontSize(10).fillColor('#6b7280').text('Booking Payment Receipt', { align: 'left' });
        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#e5e7eb').stroke();
        doc.moveDown(1);

        const statusLabel = String(booking.status || '').replace('_', ' ').toUpperCase();
        doc.fontSize(11).fillColor('#111827').text(`Reference Code: ${booking.referenceCode}`);
        doc.fillColor('#111827').text('Status: ', { continued: true });
        doc.fillColor(statusColor(booking.status)).text(statusLabel);
        doc.fillColor('#111827').text(`Issued On: ${new Date().toLocaleString('en-GB')}`);
        doc.moveDown(1);

        doc.fontSize(13).fillColor('#111827').text('Venue Details', { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(11).fillColor('#374151');
        doc.text(`Venue: ${booking.venueId?.title || 'N/A'}`);
        doc.text(`Category: ${booking.venueId?.category || 'N/A'}`);
        doc.text(`Location: ${booking.venueId?.location || 'N/A'}`);
        doc.text(`Date: ${new Date(booking.bookingDate).toLocaleDateString('en-GB')}`);
        doc.text(`Time Slot: ${booking.startTime} - ${booking.endTime} (${booking.bookingType})`);
        doc.moveDown(1);

        doc.fontSize(13).fillColor('#111827').text('Parties', { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(11).fillColor('#374151');
        doc.text(
            `Renter: ${booking.renterId?.fullname || 'N/A'} (${booking.renterId?.email || '—'})`
        );
        doc.text(`Host: ${booking.hostId?.fullname || 'N/A'} (${booking.hostId?.email || '—'})`);
        doc.moveDown(1);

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
    });

const buildEmailContent = ({ event, booking, recipientName, receiptNumber }) => {
    const ref = booking.referenceCode;
    const dateStr = new Date(booking.bookingDate).toLocaleDateString('en-GB', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });

    if (event === 'receipt') {
        return {
            subject: `Receipt — ${ref} | SpaceShare`,
            text: [
                `Hi ${recipientName || 'there'},`,
                ``,
                `Attached is your SpaceShare booking receipt.`,
                `Reference: ${ref}`,
                `Venue: ${booking.venueId?.title || 'N/A'}`,
                `Date: ${dateStr} (${booking.startTime}–${booking.endTime})`,
                `Amount Paid: KES ${Number(booking.amountPaid || 0).toLocaleString()} / ${Number(
                    booking.totalAmount || 0
                ).toLocaleString()}`,
                receiptNumber ? `M-Pesa Receipt: ${receiptNumber}` : null,
            ]
                .filter(Boolean)
                .join('\n'),
        };
    }

    if (event === 'confirmation') {
        return {
            subject: `Booking Confirmed — ${ref} | SpaceShare`,
            text: [
                `Hi ${recipientName || 'there'},`,
                ``,
                `Your SpaceShare booking is confirmed. Your PDF receipt is attached.`,
                `Reference: ${ref}`,
                `Venue: ${booking.venueId?.title || 'N/A'}`,
                `Date: ${dateStr} (${booking.startTime}–${booking.endTime})`,
                `Amount Paid: KES ${Number(booking.amountPaid || 0).toLocaleString()} / ${Number(
                    booking.totalAmount || 0
                ).toLocaleString()}`,
                receiptNumber ? `M-Pesa Receipt: ${receiptNumber}` : null,
            ]
                .filter(Boolean)
                .join('\n'),
        };
    }

    if (event === 'cancellation') {
        return {
            subject: `Booking Cancelled — ${ref} | SpaceShare`,
            text: [
                `Hi ${recipientName || 'there'},`,
                ``,
                `Your SpaceShare booking (${ref}) for ${dateStr} has been cancelled.`,
                booking.cancellationReason ? `Reason: ${booking.cancellationReason}` : null,
            ]
                .filter(Boolean)
                .join('\n'),
        };
    }

    return {
        subject: `Reminder: Upcoming Booking — ${ref} | SpaceShare`,
        text: [
            `Hi ${recipientName || 'there'},`,
            ``,
            `Reminder: your SpaceShare booking (${ref}) is scheduled for ${dateStr} (${booking.startTime}–${booking.endTime}).`,
        ].join('\n'),
    };
};

export const sendBookingEmail = async ({
    bookingId,
    event,
    to,
    recipientName,
    receiptNumber,
    force = false,
    attachments = [],
}) => {
    const booking = await Booking.findById(bookingId)
        .populate('venueId', 'title category location')
        .populate('renterId', 'fullname email phone')
        .populate('hostId', 'fullname email phone');

    if (!booking) return { skipped: true, reason: 'Booking not found' };

    if (!force) {
        const alreadySent = booking.emailLogs?.some(
            (log) => log.event === event && log.status === 'sent'
        );
        if (alreadySent) {
            return { skipped: true, reason: `Already sent ${event}` };
        }
    }

    const transport = getTransporter();
    const from = process.env.EMAIL_FROM || process.env.SMTP_USER;

    if (!transport || !to) {
        booking.emailLogs.push({
            event,
            status: 'failed',
            errorMessage: !to ? 'Missing recipient email' : 'SMTP env vars not configured',
            sentAt: new Date(),
        });
        await booking.save();
        return { sent: false, reason: !to ? 'Missing recipient email' : 'SMTP not configured' };
    }

    try {
        const { subject, text } = buildEmailContent({
            event,
            booking,
            recipientName,
            receiptNumber,
        });

        await transport.sendMail({
            from,
            to,
            subject,
            text,
            attachments,
        });

        booking.emailLogs.push({
            event,
            status: 'sent',
            errorMessage: '',
            sentAt: new Date(),
        });
        await booking.save();
        return { sent: true };
    } catch (error) {
        booking.emailLogs.push({
            event,
            status: 'failed',
            errorMessage: String(error?.message || 'SMTP send failed').slice(0, 300),
            sentAt: new Date(),
        });
        await booking.save();
        return { sent: false, error: error?.message };
    }
};

export const sendBookingConfirmationWithReceipt = async (bookingId, receiptNumber) => {
    if (!bookingId) return { skipped: true, reason: 'Missing bookingId' };

    const claimed = await Booking.findOneAndUpdate(
        {
            _id: bookingId,
            status: 'confirmed',
            confirmationEmailSentAt: null,
            'emailLogs.event': { $ne: 'confirmation' },
        },
        { $set: { confirmationEmailSentAt: new Date() } },
        { new: true }
    )
        .populate('venueId', 'title category location')
        .populate('renterId', 'fullname email phone')
        .populate('hostId', 'fullname email phone');

    if (!claimed) {
        return { skipped: true, reason: 'Confirmation email already claimed or sent' };
    }

    const recipientEmail = claimed.renterId?.email;
    if (!recipientEmail) {
        await Booking.findByIdAndUpdate(bookingId, { $set: { confirmationEmailSentAt: null } });
        return { skipped: true, reason: 'Missing renter email' };
    }

    try {
        const pdfBuffer = await generateReceiptPdfBuffer(claimed);
        const result = await sendBookingEmail({
            bookingId: claimed._id,
            event: 'confirmation',
            to: recipientEmail,
            recipientName: claimed.renterId?.fullname,
            receiptNumber,
            force: true,
            attachments: [
                {
                    filename: `SpaceShare-Receipt-${claimed.referenceCode}.pdf`,
                    content: pdfBuffer,
                    contentType: 'application/pdf',
                },
            ],
        });

        if (!result.sent) {
            await Booking.findByIdAndUpdate(bookingId, { $set: { confirmationEmailSentAt: null } });
        }

        return result;
    } catch (error) {
        await Booking.findByIdAndUpdate(bookingId, { $set: { confirmationEmailSentAt: null } });
        console.error('Confirmation PDF receipt email error:', error.message);
        return { sent: false, error: error.message };
    }
};

export const sendBookingReceiptSms = async ({ booking, phone }) => {
    if (!phone) {
        return { sent: false, skipped: true, reason: 'Missing phone number' };
    }
    // Wire Africa's Talking / Twilio here when SMS credentials are added.
    return {
        sent: false,
        skipped: true,
        reason: 'SMS provider not configured',
    };
};