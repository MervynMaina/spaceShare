import crypto from 'crypto';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import Venue from '../models/Venue.js';
import { sendBookingEmail } from '../utils/mailer.js';
import { checkVenueSlotAvailability } from '../utils/slotAvailability.js';

const HOLD_MINUTES = 15;

const generateReferenceCode = () => {
    const stamp = Date.now().toString(36).toUpperCase();
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `SPS-${stamp}-${rand}`;
};

export const addBlockedDate = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const isOwner = venue.hostId.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Not authorized to block dates for this venue');
        }

        const { date, startTime = '00:00', endTime = '23:59', isFullDay = true, reason } = req.body;
        if (!date) {
            res.status(400);
            throw new Error('Block date is required');
        }

        venue.blockedDates.push({
            date: new Date(date),
            startTime,
            endTime,
            isFullDay: Boolean(isFullDay),
            reason: reason || 'Blocked by host',
        });

        await venue.save();
        res.status(201).json({ success: true, blockedDates: venue.blockedDates });
    } catch (error) {
        next(error);
    }
};

export const removeBlockedDate = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const isOwner = venue.hostId.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Not authorized to modify blocks for this venue');
        }

        const idx = Number(req.params.index);
        if (Number.isNaN(idx) || idx < 0 || idx >= venue.blockedDates.length) {
            res.status(400);
            throw new Error('Invalid blocked date index');
        }

        venue.blockedDates.splice(idx, 1);
        await venue.save();

        res.status(200).json({ success: true, blockedDates: venue.blockedDates });
    } catch (error) {
        next(error);
    }
};

export const checkAvailability = async (req, res, next) => {
    try {
        const { venueId, bookingDate, bookingType = 'hourly', startTime, endTime } = req.query;
        const venue = await Venue.findById(venueId);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const result = await checkVenueSlotAvailability({
            venue,
            bookingDate,
            bookingType,
            startTime,
            endTime,
        });

        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
};

export const createBooking = async (req, res, next) => {
    try {
        const {
            venueId,
            bookingType = 'hourly',
            bookingDate,
            startTime = '08:00',
            endTime = '18:00',
            paymentType = 'full',
            hours = 1,
        } = req.body;

        const venue = await Venue.findById(venueId);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }
        if (venue.hostId.toString() === req.user._id.toString()) {
            res.status(403);
            throw new Error('Hosts cannot book their own venue listings');
        }
        if (venue.approvalStatus !== 'approved') {
            res.status(400);
            throw new Error('Venue is not approved for bookings yet');
        }

        const availability = await checkVenueSlotAvailability({
            venue,
            bookingDate,
            bookingType,
            startTime,
            endTime,
        });

        if (!availability.available) {
            res.status(409);
            throw new Error(availability.reason);
        }

        const baseAmount =
            bookingType === 'daily'
                ? venue.dailyRate
                : Number(venue.hourlyRate) * Math.max(1, Number(hours));

        if (!baseAmount || baseAmount <= 0) {
            res.status(400);
            throw new Error('Venue rate is not configured for this booking type');
        }

        const totalAmount = paymentType === 'deposit' ? Math.ceil(baseAmount * 0.5) : baseAmount;

        const booking = await Booking.create({
            referenceCode: generateReferenceCode(),
            venueId: venue._id,
            renterId: req.user._id,
            hostId: venue.hostId,
            bookingType,
            bookingDate: new Date(bookingDate),
            startTime: bookingType === 'daily' ? '00:00' : startTime,
            endTime: bookingType === 'daily' ? '23:59' : endTime,
            paymentType,
            totalAmount,
            status: 'pending_payment',
            slotHoldExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
        });

        res.status(201).json({ success: true, booking });
    } catch (error) {
        next(error);
    }
};

export const getMyBookings = async (req, res, next) => {
    try {
        const filter =
            req.user.role === 'admin'
                ? {}
                : req.user.role === 'host'
                    ? { hostId: req.user._id }
                    : { renterId: req.user._id };

        const bookings = await Booking.find(filter)
            .populate('venueId', 'title category location images')
            .populate('renterId', 'fullname email phone')
            .populate('hostId', 'fullname email phone')
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, bookings });
    } catch (error) {
        next(error);
    }
};

export const cancelBooking = async (req, res, next) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            res.status(404);
            throw new Error('Booking not found');
        }

        const isRenter = booking.renterId.toString() === req.user._id.toString();
        const isHost = booking.hostId.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';

        if (!isRenter && !isHost && !isAdmin) {
            res.status(403);
            throw new Error('Not authorized to cancel this booking');
        }

        if (booking.status === 'cancelled') {
            res.status(400);
            throw new Error('Booking is already cancelled');
        }

        booking.status = 'cancelled';
        booking.slotHoldExpiresAt = undefined;
        booking.cancellationReason = req.body?.reason || 'Cancelled by user';
        await booking.save();

        // Non-blocking cancellation email dispatch
        User.findById(booking.renterId)
            .select('fullname email')
            .then((renter) => {
                if (!renter?.email) return;
                return sendBookingEmail({
                    bookingId: booking._id,
                    event: 'cancellation',
                    to: renter.email,
                    recipientName: renter.fullname,
                });
            })
            .catch((err) => console.error('Cancellation email error:', err.message));

        res.status(200).json({ success: true, booking });
    } catch (error) {
        next(error);
    }
};