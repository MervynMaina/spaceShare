import Booking from '../models/Booking.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import {
    initiateStkPush,
    normalizeKenyanPhone,
    queryStkStatus,
} from '../utils/daraja.js';
import { sendBookingEmail } from '../utils/mailer.js';

const extractCallbackMeta = (items = []) => {
    const map = {};
    for (const item of items) {
        if (item?.Name) map[item.Name] = item.Value;
    }
    return map;
};

const notifyBookingConfirmation = async (booking, receiptNumber) => {
    try {
        if (!booking) return;
        const alreadySent = booking.emailLogs?.some(
            (log) => log.event === 'confirmation' && log.status === 'sent'
        );
        if (alreadySent) return;

        const renter = await User.findById(booking.renterId).select('fullname email');
        if (!renter?.email) return;

        await sendBookingEmail({
            bookingId: booking._id,
            event: 'confirmation',
            to: renter.email,
            recipientName: renter.fullname,
            receiptNumber,
        });
    } catch (err) {
        console.error('Confirmation email error:', err.message);
    }
};

export const initiatePayment = async (req, res, next) => {
    try {
        const { bookingId, phoneNumber } = req.body;

        if (!bookingId || !phoneNumber) {
            res.status(400);
            throw new Error('bookingId and phoneNumber are required');
        }

        const formattedPhone = normalizeKenyanPhone(phoneNumber);
        if (!formattedPhone) {
            res.status(400);
            throw new Error('Enter a valid Kenyan M-Pesa number (e.g. 2547XXXXXXXX or 07XXXXXXXX)');
        }

        const booking = await Booking.findById(bookingId);
        if (!booking) {
            res.status(404);
            throw new Error('Booking not found');
        }

        if (booking.renterId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Not authorized to pay for this booking');
        }

        if (booking.status === 'cancelled' || booking.status === 'expired') {
            res.status(400);
            throw new Error(`Cannot pay for a ${booking.status} booking`);
        }

        const balanceDue = Math.max(0, Number(booking.totalAmount) - Number(booking.amountPaid || 0));
        const amountToCharge =
            booking.paymentType === 'deposit' && Number(booking.amountPaid || 0) === 0
                ? Math.max(1, Math.round(Number(booking.totalAmount) * 0.5))
                : Math.round(balanceDue);

        if (amountToCharge <= 0) {
            res.status(400);
            throw new Error('Booking is already fully paid');
        }

        const transaction = await Transaction.create({
            bookingId: booking._id,
            userId: req.user._id,
            provider: 'mpesa_daraja',
            phoneNumber: formattedPhone,
            amount: amountToCharge,
            status: 'pending',
        });

        const stkResponse = await initiateStkPush({
            phoneNumber: formattedPhone,
            amount: amountToCharge,
            accountReference: booking.referenceCode || booking._id.toString().slice(-8),
            transactionDesc: 'SpaceShare',
        });

        transaction.merchantRequestID = stkResponse.MerchantRequestID;
        transaction.checkoutRequestID = stkResponse.CheckoutRequestID;
        transaction.resultDesc = stkResponse.CustomerMessage || stkResponse.ResponseDescription || '';
        await transaction.save();

        res.status(200).json({
            success: true,
            message: stkResponse.CustomerMessage || 'STK Push sent. Check your phone.',
            transaction,
            stkResponse,
        });
    } catch (error) {
        next(error);
    }
};

export const handleDarajaCallback = async (req, res) => {
    // Always acknowledge Safaricom quickly with 200 to prevent retries on malformed payloads
    try {
        const callback = req.body?.Body?.stkCallback;
        if (!callback) {
            return res.status(200).json({ ResultCode: 0, ResultDesc: 'Ignored non-STK payload' });
        }

        const {
            MerchantRequestID,
            CheckoutRequestID,
            ResultCode,
            ResultDesc,
            CallbackMetadata,
        } = callback;

        const transaction = await Transaction.findOne({
            $or: [
                ...(CheckoutRequestID ? [{ checkoutRequestID: CheckoutRequestID }] : []),
                ...(MerchantRequestID ? [{ merchantRequestID: MerchantRequestID }] : []),
            ],
        });

        if (!transaction) {
            return res.status(200).json({ ResultCode: 0, ResultDesc: 'Transaction not found' });
        }

        // Idempotency guard: do not re-apply confirmed callbacks
        if (transaction.status === 'confirmed') {
            return res.status(200).json({ ResultCode: 0, ResultDesc: 'Already confirmed' });
        }

        const meta = extractCallbackMeta(CallbackMetadata?.Item || []);
        const numericCode = Number(ResultCode);

        transaction.resultCode = String(ResultCode);
        transaction.resultDesc = ResultDesc || '';
        transaction.rawCallback = req.body;

        if (numericCode === 0) {
            transaction.status = 'confirmed';
            transaction.mpesaReceiptNumber = meta.MpesaReceiptNumber || transaction.mpesaReceiptNumber;
            transaction.paidAt = new Date();
            await transaction.save();

            const booking = await Booking.findById(transaction.bookingId);
            if (booking && booking.status !== 'cancelled') {
                const paidAmount = Number(meta.Amount || transaction.amount || 0);
                booking.amountPaid = Number(booking.amountPaid || 0) + paidAmount;
                booking.status = 'confirmed';
                booking.slotHoldExpiresAt = undefined;
                await booking.save();

                // Non-blocking email dispatch
                notifyBookingConfirmation(booking, transaction.mpesaReceiptNumber);
            }
        } else {
            transaction.status = numericCode === 1032 ? 'cancelled' : 'failed';
            await transaction.save();
        }

        return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback processed' });
    } catch (error) {
        console.error('Daraja callback error:', error.message);
        return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received with error' });
    }
};

export const getTransactionStatus = async (req, res, next) => {
    try {
        const transaction = await Transaction.findById(req.params.id);
        if (!transaction) {
            res.status(404);
            throw new Error('Transaction not found');
        }

        if (transaction.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Not authorized to view this transaction');
        }

        if (req.query.refresh === 'true' && transaction.status === 'pending' && transaction.checkoutRequestID) {
            try {
                const queryRes = await queryStkStatus(transaction.checkoutRequestID);
                const code = Number(queryRes?.ResultCode);
                if (code === 0) {
                    transaction.status = 'confirmed';
                    transaction.resultCode = String(queryRes.ResultCode);
                    transaction.resultDesc = queryRes.ResultDesc || '';
                    transaction.paidAt = new Date();
                    await transaction.save();

                    const booking = await Booking.findByIdAndUpdate(
                        transaction.bookingId,
                        {
                            status: 'confirmed',
                            $unset: { slotHoldExpiresAt: '' },
                        },
                        { new: true }
                    );

                    // Non-blocking email dispatch
                    notifyBookingConfirmation(booking, transaction.mpesaReceiptNumber);
                }
            } catch {
                // Sandbox STK Query frequently returns 500/processing while prompt is still open
            }
        }

        res.status(200).json({ success: true, transaction });
    } catch (error) {
        next(error);
    }
};