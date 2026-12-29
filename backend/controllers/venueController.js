import Venue from '../models/Venue.js';
import { uploadBufferToCloudinary, deleteFromCloudinary } from '../utils/cloudinaryHelper.js';

const parseArrayField = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
    try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
    } catch {
        // fallback to comma-separated string
    }
    return String(val)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
};

export const createVenue = async (req, res, next) => {
    try {
        const {
            title,
            category,
            location,
            capacity,
            pricingModel,
            hourlyRate,
            dailyRate,
            description,
            amenities,
        } = req.body;

        const images = [];
        if (req.files?.images?.length) {
            for (const file of req.files.images) {
                images.push(await uploadBufferToCloudinary(file.buffer, 'spaceshare/venues/gallery'));
            }
        }

        let floorPlan;
        if (req.files?.floorPlan?.[0]) {
            floorPlan = await uploadBufferToCloudinary(
                req.files.floorPlan[0].buffer,
                'spaceshare/venues/floorplans'
            );
        }

        let hostLogo;
        if (req.files?.hostLogo?.[0]) {
            hostLogo = await uploadBufferToCloudinary(
                req.files.hostLogo[0].buffer,
                'spaceshare/venues/logos'
            );
        }

        const venue = await Venue.create({
            hostId: req.user._id,
            title,
            category,
            location,
            capacity: Number(capacity),
            pricingModel: pricingModel || 'both',
            hourlyRate: Number(hourlyRate || 0),
            dailyRate: Number(dailyRate || 0),
            description: description || '',
            amenities: parseArrayField(amenities),
            images,
            floorPlan,
            hostLogo,
            approvalStatus: 'pending', // Admin reviews before public search
        });

        res.status(201).json({ success: true, venue });
    } catch (error) {
        next(error);
    }
};

export const getVenues = async (req, res, next) => {
    try {
        const {
            search,
            category,
            location,
            minCapacity,
            minPrice,
            maxPrice,
            sort = 'newest',
            page = 1,
            limit = 9,
            includeAll,
        } = req.query;

        const filter = {};

        // Public catalog only shows approved listings unless admin requests all
        if (!(includeAll === 'true' && req.user?.role === 'admin')) {
            filter.approvalStatus = 'approved';
        }

        if (category) filter.category = category;
        if (location) filter.location = { $regex: location, $options: 'i' };
        if (minCapacity) filter.capacity = { $gte: Number(minCapacity) };

        if (minPrice || maxPrice) {
            const priceCond = {};
            if (minPrice) priceCond.$gte = Number(minPrice);
            if (maxPrice) priceCond.$lte = Number(maxPrice);
            filter.$or = [{ hourlyRate: priceCond }, { dailyRate: priceCond }];
        }

        if (search) {
            filter.$text = { $search: search };
        }

        const sortMap = {
            newest: { createdAt: -1 },
            price_asc: { hourlyRate: 1, dailyRate: 1 },
            price_desc: { hourlyRate: -1, dailyRate: -1 },
            capacity_desc: { capacity: -1 },
        };

        const pageNum = Math.max(1, Number(page));
        const limitNum = Math.min(50, Math.max(1, Number(limit)));
        const skip = (pageNum - 1) * limitNum;

        const [venues, total] = await Promise.all([
            Venue.find(filter)
                .populate('hostId', 'fullname email phone avatar')
                .sort(sortMap[sort] || sortMap.newest)
                .skip(skip)
                .limit(limitNum),
            Venue.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            venues,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                pages: Math.ceil(total / limitNum) || 1,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const getMyVenues = async (req, res, next) => {
    try {
        const venues = await Venue.find({ hostId: req.user._id }).sort({ createdAt: -1 });
        res.status(200).json({ success: true, venues });
    } catch (error) {
        next(error);
    }
};

export const getVenueById = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id).populate(
            'hostId',
            'fullname email phone avatar'
        );
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }
        res.status(200).json({ success: true, venue });
    } catch (error) {
        next(error);
    }
};

export const updateVenue = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const isOwner = venue.hostId.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) {
            res.status(403);
            throw new Error('Not authorized to update this venue');
        }

        const fields = [
            'title',
            'category',
            'location',
            'capacity',
            'pricingModel',
            'hourlyRate',
            'dailyRate',
            'description',
        ];
        for (const key of fields) {
            if (req.body[key] !== undefined) {
                venue[key] = ['capacity', 'hourlyRate', 'dailyRate'].includes(key)
                    ? Number(req.body[key])
                    : req.body[key];
            }
        }
        if (req.body.amenities !== undefined) {
            venue.amenities = parseArrayField(req.body.amenities);
        }

        // Replace hostLogo and clean up old Cloudinary asset
        if (req.files?.hostLogo?.[0]) {
            if (venue.hostLogo?.publicId) await deleteFromCloudinary(venue.hostLogo.publicId);
            venue.hostLogo = await uploadBufferToCloudinary(
                req.files.hostLogo[0].buffer,
                'spaceshare/venues/logos'
            );
        }

        // Replace floorPlan and clean up old Cloudinary asset
        if (req.files?.floorPlan?.[0]) {
            if (venue.floorPlan?.publicId) await deleteFromCloudinary(venue.floorPlan.publicId);
            venue.floorPlan = await uploadBufferToCloudinary(
                req.files.floorPlan[0].buffer,
                'spaceshare/venues/floorplans'
            );
        }

        // Replace or append gallery images
        if (req.files?.images?.length) {
            const uploaded = [];
            for (const file of req.files.images) {
                uploaded.push(await uploadBufferToCloudinary(file.buffer, 'spaceshare/venues/gallery'));
            }
            if (req.body.replaceImages === 'true') {
                for (const img of venue.images) {
                    await deleteFromCloudinary(img.publicId);
                }
                venue.images = uploaded;
            } else {
                venue.images.push(...uploaded);
            }
        }

        // Re-queue host edits for admin approval
        if (!isAdmin) {
            venue.approvalStatus = 'pending';
        }

        await venue.save();
        res.status(200).json({ success: true, venue });
    } catch (error) {
        next(error);
    }
};

export const deleteVenue = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        const isOwner = venue.hostId.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) {
            res.status(403);
            throw new Error('Not authorized to delete this venue');
        }

        await Promise.all([
            ...(venue.images || []).map((img) => deleteFromCloudinary(img.publicId)),
            deleteFromCloudinary(venue.floorPlan?.publicId),
            deleteFromCloudinary(venue.hostLogo?.publicId),
        ]);

        await venue.deleteOne();
        res.status(200).json({ success: true, message: 'Venue deleted' });
    } catch (error) {
        next(error);
    }
};

export const moderateVenue = async (req, res, next) => {
    try {
        const { approvalStatus, rejectionReason, isFeatured } = req.body;
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }

        if (approvalStatus) {
            venue.approvalStatus = approvalStatus;
            if ('isApproved' in venue) {
                venue.isApproved = approvalStatus === 'approved';
            }
        }
        if (rejectionReason !== undefined) venue.rejectionReason = rejectionReason;
        if (isFeatured !== undefined) venue.isFeatured = Boolean(isFeatured);

        await venue.save();
        res.status(200).json({ success: true, venue });
    } catch (error) {
        next(error);
    }
};