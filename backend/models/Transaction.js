import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
    {
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Booking',
            required: true,
            index: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        provider: {
            type: String,
            enum: ['mpesa_daraja'],
            default: 'mpesa_daraja',
        },
        phoneNumber: {
            type: String,
            required: true,
            trim: true,
        },
        amount: {
            type: Number,
            required: true,
            min: 1,
        },
        merchantRequestID: { type: String, index: true },
        checkoutRequestID: { type: String, unique: true, sparse: true, index: true },
        mpesaReceiptNumber: { type: String, default: '' },
        status: {
            type: String,
            enum: ['pending', 'confirmed', 'failed', 'cancelled'],
            default: 'pending',
            index: true,
        },
        resultCode: { type: String, default: '' },
        resultDesc: { type: String, default: '' },
        rawCallback: { type: mongoose.Schema.Types.Mixed },
        paidAt: { type: Date },
    },
    { timestamps: true }
);

export default mongoose.model('Transaction', transactionSchema);