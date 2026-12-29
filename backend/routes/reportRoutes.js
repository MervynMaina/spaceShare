import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
    downloadBookingReceipt,
    emailBookingReceipt,
    exportBookingsExcel,
} from '../controllers/reportController.js';

const router = express.Router();

router.use(protect);

// Renter (own), Host (own venue), or Admin
router.get('/bookings/:id/receipt', downloadBookingReceipt);

router.post('/bookings/:id/receipt/email', emailBookingReceipt);

// Host (own venue bookings) or Admin (all)
router.get('/bookings/export', authorize('host', 'admin'), exportBookingsExcel);

export default router;