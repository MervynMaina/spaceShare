import '../models/User.js';
import Booking from '../models/Booking.js';
import { sendBookingEmail } from './mailer.js';

export const runUpcomingBookingReminders = async ({ windowHours = 24 } = {}) => {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + windowHours * 60 * 60 * 1000);

    const bookings = await Booking.find({
        status: 'confirmed',
        bookingDate: { $gte: now, $lte: windowEnd },
        emailLogs: {
            $not: {
                $elemMatch: { event: 'reminder', status: 'sent' },
            },
        },
    }).populate('renterId', 'fullname email');

    const summary = {
        checked: bookings.length,
        sent: 0,
        skippedOrFailed: 0,
    };

    for (const booking of bookings) {
        const renterEmail = booking.renterId?.email;
        const renterName = booking.renterId?.fullname;

        const result = await sendBookingEmail({
            bookingId: booking._id,
            event: 'reminder',
            to: renterEmail,
            recipientName: renterName,
        });

        if (result?.sent) {
            summary.sent += 1;
        } else {
            summary.skippedOrFailed += 1;
        }
    }

    return summary;
};