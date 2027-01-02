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

const normalizeMediaList = (input, resourceType = 'image') => {
    if (!input) return [];
    let list = input;
    if (typeof input === 'string') {
        try {
            list = JSON.parse(input);
        } catch {
            list = input.split(',');
        }
    }
    if (!Array.isArray(list)) return [];

    return list
        .map((item) => {
            if (typeof item === 'string') {
                const url = item.trim();
                return url ? { url, publicId: '', resourceType } : null;
            }
            if (item && typeof item === 'object' && item.url) {
                return {
                    url: String(item.url).trim(),
                    publicId: item.publicId ? String(item.publicId) : '',
                    resourceType: item.resourceType || resourceType,
                };
            }
            return null;
        })
        .filter(Boolean);
};

const normalizeUploadedAsset = (uploaded, fallbackType = 'image') => {
    if (!uploaded) return null;
    if (typeof uploaded === 'string') {
        return { url: uploaded, publicId: '', resourceType: fallbackType };
    }
    return {
        url: uploaded.url || uploaded.secure_url || '',
        publicId: uploaded.publicId || uploaded.public_id || '',
        resourceType: uploaded.resourceType || fallbackType,
    };
};

const canManageVenue = (venue, user) =>
    venue.hostId.toString() === user._id.toString() || user.role === 'admin';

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
            rules,
            amenities,
            isActive,
        } = req.body;

        const images = normalizeMediaList(req.body.images, 'image');
        if (req.files?.images?.length) {
            for (const file of req.files.images) {
                const uploaded = await uploadBufferToCloudinary(
                    file.buffer,
                    'spaceshare/venues/gallery'
                );
                const asset = normalizeUploadedAsset(uploaded, 'image');
                if (asset?.url) images.push(asset);
            }
        }

        const videos = normalizeMediaList(req.body.videos, 'video');
        const videoFiles = [...(req.files?.videos || []), ...(req.files?.media || [])].filter(
            (f) => f.mimetype?.startsWith('video/')
        );
        for (const file of videoFiles) {
            const uploaded = await uploadBufferToCloudinary(
                file.buffer,
                'spaceshare/venues/videos',
                'video'
            );
            const asset = normalizeUploadedAsset(uploaded, 'video');
            if (asset?.url) videos.push(asset);
        }

        let floorPlan;
        if (req.files?.floorPlan?.[0]) {
            const uploaded = await uploadBufferToCloudinary(
                req.files.floorPlan[0].buffer,
                'spaceshare/venues/floorplans'
            );
            floorPlan = normalizeUploadedAsset(uploaded, 'image');
        }

        let hostLogo;
        if (req.files?.hostLogo?.[0]) {
            const uploaded = await uploadBufferToCloudinary(
                req.files.hostLogo[0].buffer,
                'spaceshare/venues/logos'
            );
            hostLogo = normalizeUploadedAsset(uploaded, 'image');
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
            rules: rules || '',
            amenities: parseArrayField(amenities),
            images,
            videos,
            floorPlan,
            hostLogo,
            isActive: isActive !== undefined ? isActive === true || isActive === 'true' : true,
            approvalStatus: req.user.role === 'admin' ? 'approved' : 'pending',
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

        if (!(includeAll === 'true' && req.user?.role === 'admin')) {
            filter.approvalStatus = 'approved';
            filter.isActive = { $ne: false };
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

        const isAdmin = req.user.role === 'admin';
        if (!canManageVenue(venue, req.user)) {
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
            'rules',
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

        if (req.body.isActive !== undefined) {
            venue.isActive = req.body.isActive === true || req.body.isActive === 'true';
        }

        // Sync reordering / removals for images
        let nextImages = venue.images || [];
        if (req.body.images !== undefined) {
            const desired = normalizeMediaList(req.body.images, 'image');
            const desiredUrls = new Set(desired.map((d) => d.url));
            const removed = nextImages.filter((img) => !desiredUrls.has(img.url));
            await Promise.all(
                removed.filter((img) => img.publicId).map((img) => deleteFromCloudinary(img.publicId))
            );
            nextImages = desired;
        }

        if (req.files?.images?.length) {
            const uploadedAssets = [];
            for (const file of req.files.images) {
                const uploaded = await uploadBufferToCloudinary(
                    file.buffer,
                    'spaceshare/venues/gallery'
                );
                const asset = normalizeUploadedAsset(uploaded, 'image');
                if (asset?.url) uploadedAssets.push(asset);
            }
            if (req.body.replaceImages === 'true') {
                await Promise.all(
                    (venue.images || [])
                        .filter((img) => img.publicId)
                        .map((img) => deleteFromCloudinary(img.publicId))
                );
                nextImages = uploadedAssets;
            } else {
                nextImages = [...nextImages, ...uploadedAssets];
            }
        }
        venue.images = nextImages;

        // Sync reordering / removals for videos
        let nextVideos = venue.videos || [];
        if (req.body.videos !== undefined) {
            const desired = normalizeMediaList(req.body.videos, 'video');
            const desiredUrls = new Set(desired.map((d) => d.url));
            const removed = nextVideos.filter((vid) => !desiredUrls.has(vid.url));
            await Promise.all(
                removed.filter((vid) => vid.publicId).map((vid) => deleteFromCloudinary(vid.publicId))
            );
            nextVideos = desired;
        }

        const videoFiles = [...(req.files?.videos || []), ...(req.files?.media || [])].filter(
            (f) => f.mimetype?.startsWith('video/')
        );
        for (const file of videoFiles) {
            const uploaded = await uploadBufferToCloudinary(
                file.buffer,
                'spaceshare/venues/videos',
                'video'
            );
            const asset = normalizeUploadedAsset(uploaded, 'video');
            if (asset?.url) nextVideos.push(asset);
        }
        venue.videos = nextVideos;

        if (req.files?.hostLogo?.[0]) {
            if (venue.hostLogo?.publicId) await deleteFromCloudinary(venue.hostLogo.publicId);
            const uploaded = await uploadBufferToCloudinary(
                req.files.hostLogo[0].buffer,
                'spaceshare/venues/logos'
            );
            venue.hostLogo = normalizeUploadedAsset(uploaded, 'image');
        }

        if (req.files?.floorPlan?.[0]) {
            if (venue.floorPlan?.publicId) await deleteFromCloudinary(venue.floorPlan.publicId);
            const uploaded = await uploadBufferToCloudinary(
                req.files.floorPlan[0].buffer,
                'spaceshare/venues/floorplans'
            );
            venue.floorPlan = normalizeUploadedAsset(uploaded, 'image');
        }

        if (!isAdmin) {
            venue.approvalStatus = 'pending';
        }

        await venue.save();
        res.status(200).json({ success: true, venue });
    } catch (error) {
        next(error);
    }
};

export const uploadVenueMediaHandler = async (req, res, next) => {
    try {
        const venue = await Venue.findById(req.params.id);
        if (!venue) {
            res.status(404);
            throw new Error('Venue not found');
        }
        if (!canManageVenue(venue, req.user)) {
            res.status(403);
            throw new Error('Not authorized to upload media for this venue');
        }

        const addedImages = [];
        const addedVideos = [];

        const imageFiles = [
            ...(req.files?.images || []),
            ...(req.files?.media || []).filter((f) => f.mimetype?.startsWith('image/')),
        ];
        for (const file of imageFiles) {
            const uploaded = await uploadBufferToCloudinary(
                file.buffer,
                'spaceshare/venues/gallery'
            );
            const asset = normalizeUploadedAsset(uploaded, 'image');
            if (asset?.url) {
                venue.images.push(asset);
                addedImages.push(asset);
            }
        }

        const videoFiles = [
            ...(req.files?.videos || []),
            ...(req.files?.media || []).filter((f) => f.mimetype?.startsWith('video/')),
        ];
        for (const file of videoFiles) {
            const uploaded = await uploadBufferToCloudinary(
                file.buffer,
                'spaceshare/venues/videos',
                'video'
            );
            const asset = normalizeUploadedAsset(uploaded, 'video');
            if (asset?.url) {
                venue.videos.push(asset);
                addedVideos.push(asset);
            }
        }

        if (req.user.role !== 'admin') {
            venue.approvalStatus = 'pending';
        }

        await venue.save();
        res.status(200).json({
            success: true,
            images: venue.images,
            videos: venue.videos,
            addedImages,
            addedVideos,
            venue,
        });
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

        if (!canManageVenue(venue, req.user)) {
            res.status(403);
            throw new Error('Not authorized to delete this venue');
        }

        await Promise.all([
            ...(venue.images || [])
                .filter((img) => img.publicId)
                .map((img) => deleteFromCloudinary(img.publicId)),
            ...(venue.videos || [])
                .filter((vid) => vid.publicId)
                .map((vid) => deleteFromCloudinary(vid.publicId, 'video')),
            venue.floorPlan?.publicId ? deleteFromCloudinary(venue.floorPlan.publicId) : null,
            venue.hostLogo?.publicId ? deleteFromCloudinary(venue.hostLogo.publicId) : null,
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