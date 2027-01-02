import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
    {
        referenceCode: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        venueId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Venue',
            required: true,
            index: true,
        },
        renterId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        hostId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        bookingType: {
            type: String,
            enum: ['hourly', 'daily'],
            required: true,
        },
        bookingDate: {
            type: Date,
            required: true,
            index: true,
        },
        startTime: { type: String, default: '08:00' },
        endTime: { type: String, default: '18:00' },
        paymentType: {
            type: String,
            enum: ['deposit', 'full'],
            default: 'full',
        },
        totalAmount: { type: Number, required: true, min: 0 },
        amountPaid: { type: Number, default: 0, min: 0 },
        status: {
            type: String,
            enum: ['pending_payment', 'confirmed', 'cancelled', 'expired', 'completed'],
            default: 'pending_payment',
            index: true,
        },
        slotHoldExpiresAt: {
            type: Date,
            index: true,
        },
        cancellationReason: { type: String, trim: true, default: '' },
        confirmationEmailSentAt: { type: Date, default: null },
        emailLogs: [
            {
                event: { type: String, enum: ['confirmation', 'cancellation', 'reminder', 'receipt'] },
                status: { type: String, enum: ['sent', 'failed'], required: true },
                errorMessage: { type: String, default: '' },
                sentAt: { type: Date, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

bookingSchema.index({ venueId: 1, bookingDate: 1, status: 1 });

export default mongoose.model('Booking', bookingSchema);