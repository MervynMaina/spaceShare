import User from '../models/User.js';
import Venue from '../models/Venue.js';
import Booking from '../models/Booking.js';
import Transaction from '../models/Transaction.js';

export const getDashboardStats = async (req, res, next) => {
    try {
        const [totalUsers, totalVenues, pendingVenues, totalBookings, revenueAgg] =
            await Promise.all([
                User.countDocuments(),
                Venue.countDocuments(),
                Venue.countDocuments({ approvalStatus: 'pending' }),
                Booking.countDocuments(),
                Booking.aggregate([
                    { $match: { status: 'confirmed' } },
                    { $group: { _id: null, total: { $sum: '$amountPaid' } } },
                ]),
            ]);

        res.status(200).json({
            success: true,
            stats: {
                totalUsers,
                totalVenues,
                pendingVenues,
                totalBookings,
                totalRevenue: revenueAgg[0]?.total || 0,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find()
            .select('-password')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, users });
    } catch (error) {
        next(error);
    }
};

export const toggleUserSuspension = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }
        if (user.role === 'admin') {
            res.status(400);
            throw new Error('Cannot suspend an admin account');
        }

        user.isSuspended = !user.isSuspended;
        await user.save({ validateBeforeSave: false });

        res.status(200).json({
            success: true,
            message: user.isSuspended ? 'User suspended' : 'User reactivated',
            user: {
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                isSuspended: user.isSuspended,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const getAllVenuesAdmin = async (req, res, next) => {
    try {
        const venues = await Venue.find()
            .populate('hostId', 'fullname email')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, venues });
    } catch (error) {
        next(error);
    }
};

export const toggleVenueApproval = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const nextStatus = venue.approvalStatus === 'approved' ? 'pending' : 'approved';
        venue.approvalStatus = nextStatus;
        if ('isApproved' in venue) {
            venue.isApproved = nextStatus === 'approved';
        }
        await venue.save();

        res.status(200).json({
            success: true,
            message: nextStatus === 'approved' ? 'Venue approved' : 'Venue unapproved',
            venue,
        });
    } catch (error) {
        next(error);
    }
};

export const getBookingsAdmin = async (req, res, next) => {
    try {
        const { venueId, hostId, renterId, status, search } = req.query;
        const filter = {};

        if (venueId) filter.venueId = venueId;
        if (hostId) filter.hostId = hostId;
        if (renterId) filter.renterId = renterId;
        if (status) filter.status = status;
        if (search) {
            filter.referenceCode = { $regex: search.trim(), $options: 'i' };
        }

        const bookings = await Booking.find(filter)
            .populate('venueId', 'title location category')
            .populate('renterId', 'fullname email')
            .populate('hostId', 'fullname email')
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, bookings });
    } catch (error) {
        next(error);
    }
};

export const getAllTransactions = async (req, res, next) => {
    try {
        const { status, startDate, endDate } = req.query;
        const filter = {};

        if (status) filter.status = status;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        const transactions = await Transaction.find(filter)
            .populate({
                path: 'bookingId',
                select: 'referenceCode bookingDate status totalAmount',
                populate: { path: 'venueId', select: 'title' },
            })
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, transactions });
    } catch (error) {
        next(error);
    }
};