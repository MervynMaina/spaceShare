import { Router } from 'express';
import {
    checkAvailability,
    createBooking,
    getMyBookings,
    cancelBooking,
} from '../controllers/bookingController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/availability', checkAvailability);
router.get('/mine', protect, getMyBookings);
router.post('/', protect, createBooking);
router.patch('/:id/cancel', protect, cancelBooking);

export default router;