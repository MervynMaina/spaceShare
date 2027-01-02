import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema(
    {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
        resourceType: { type: String, enum: ['image', 'video'], default: 'image' },
    },
    { _id: false }
);

const blockedDateSchema = new mongoose.Schema(
    {
        date: { type: Date, required: true },
        startTime: { type: String, default: '00:00' },
        endTime: { type: String, default: '23:59' },
        isFullDay: { type: Boolean, default: true },
        reason: { type: String, trim: true, default: 'Blocked by host' },
    },
    { _id: false }
);

const venueSchema = new mongoose.Schema(
    {
        hostId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: [true, 'Venue title is required'],
            trim: true,
        },
        category: {
            type: String,
            enum: ['Co-Working', 'Studio', 'Event Hall', 'Concert Venue', 'Conference Hall'],
            required: true,
            index: true,
        },
        location: {
            type: String,
            required: [true, 'Location is required'],
            trim: true,
            index: true,
        },
        capacity: {
            type: Number,
            required: true,
            min: 1,
        },
        pricingModel: {
            type: String,
            enum: ['hourly', 'daily', 'both'],
            default: 'both',
        },
        hourlyRate: { type: Number, min: 0, default: 0 },
        dailyRate: { type: Number, min: 0, default: 0 },
        description: { type: String, trim: true, default: '' },
        rules: { type: String, trim: true, default: '' },
        amenities: [{ type: String, trim: true }],
        hostLogo: mediaAssetSchema,
        floorPlan: mediaAssetSchema,
        images: [mediaAssetSchema],
        videos: [mediaAssetSchema],
        isActive: { type: Boolean, default: true, index: true },
        blockedDates: [blockedDateSchema],
        approvalStatus: {
            type: String,
            enum: ['pending', 'approved', 'rejected', 'suspended'],
            default: 'pending',
            index: true,
        },
        rejectionReason: { type: String, trim: true, default: '' },
        isFeatured: { type: Boolean, default: false },
    },
    { timestamps: true }
);

venueSchema.index({ title: 'text', location: 'text', description: 'text' });

export default mongoose.model('Venue', venueSchema);