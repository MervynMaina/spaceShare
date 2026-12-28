import Booking from '../models/Booking.js';

const toMinutes = (timeStr = '00:00') => {
    const [h = 0, m = 0] = String(timeStr).split(':').map(Number);
    return h * 60 + m;
};

const isSameUtcDay = (a, b) => {
    const da = new Date(a);
    const db = new Date(b);
    return (
        da.getUTCFullYear() === db.getUTCFullYear() &&
        da.getUTCMonth() === db.getUTCMonth() &&
        da.getUTCDate() === db.getUTCDate()
    );
};

export const rangesOverlap = (startA, endA, startB, endB) =>
    toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);

export const checkVenueSlotAvailability = async ({
    venue,
    bookingDate,
    bookingType,
    startTime = '08:00',
    endTime = '18:00',
    excludeBookingId = null,
}) => {
    const targetDate = new Date(bookingDate);
    if (Number.isNaN(targetDate.getTime())) {
        return { available: false, reason: 'Invalid booking date' };
    }

    const reqStart = bookingType === 'daily' ? '00:00' : startTime;
    const reqEnd = bookingType === 'daily' ? '23:59' : endTime;

    if (bookingType === 'hourly' && toMinutes(reqStart) >= toMinutes(reqEnd)) {
        return { available: false, reason: 'End time must be after start time' };
    }

    // 1. Check host-blocked dates/slots
    for (const block of venue.blockedDates || []) {
        if (!isSameUtcDay(block.date, targetDate)) continue;
        if (block.isFullDay || bookingType === 'daily') {
            return { available: false, reason: `Venue blocked by host: ${block.reason || 'Unavailable'}` };
        }
        if (rangesOverlap(reqStart, reqEnd, block.startTime, block.endTime)) {
            return { available: false, reason: `Time slot blocked by host: ${block.reason || 'Unavailable'}` };
        }
    }

    // 2. Check existing confirmed bookings or active pending holds
    const dayStart = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 0, 0, 0));
    const dayEnd = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 23, 59, 59, 999));

    const query = {
        venueId: venue._id,
        bookingDate: { $gte: dayStart, $lte: dayEnd },
        $or: [
            { status: 'confirmed' },
            {
                status: 'pending_payment',
                slotHoldExpiresAt: { $gt: new Date() },
            },
        ],
    };

    if (excludeBookingId) {
        query._id = { $ne: excludeBookingId };
    }

    const conflicts = await Booking.find(query);
    for (const booking of conflicts) {
        if (booking.bookingType === 'daily' || bookingType === 'daily') {
            return { available: false, reason: 'Date is already reserved by another booking' };
        }
        if (rangesOverlap(reqStart, reqEnd, booking.startTime, booking.endTime)) {
            return { available: false, reason: 'Requested time slot overlaps an existing booking' };
        }
    }

    return { available: true };
};