import nodemailer from 'nodemailer';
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

const buildEmailContent = ({ event, booking, recipientName, receiptNumber }) => {
    const ref = booking.referenceCode;
    const dateStr = new Date(booking.bookingDate).toLocaleDateString('en-KE', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });

    if (event === 'confirmation') {
        return {
            subject: `Booking Confirmed — ${ref} | SpaceShare`,
            text: [
                `Hi ${recipientName || 'there'},`,
                ``,
                `Your SpaceShare booking is confirmed.`,
                `Reference: ${ref}`,
                `Date: ${dateStr} (${booking.startTime}–${booking.endTime})`,
                `Amount Paid: KES ${booking.amountPaid} / ${booking.totalAmount}`,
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
}) => {
    const booking = await Booking.findById(bookingId);
    if (!booking) return { skipped: true, reason: 'Booking not found' };

    // Idempotency guard: do not duplicate a previously sent email for this event
    const alreadySent = booking.emailLogs?.some(
        (log) => log.event === event && log.status === 'sent'
    );
    if (alreadySent) {
        return { skipped: true, reason: `Already sent ${event}` };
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
        return { sent: false };
    }

    try {
        const { subject, text } = buildEmailContent({
            event,
            booking,
            recipientName,
            receiptNumber,
        });

        await transport.sendMail({ from, to, subject, text });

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