import { Router } from 'express';
import {
    createVenue,
    getVenues,
    getMyVenues,
    getVenueById,
    updateVenue,
    uploadVenueMediaHandler,
    deleteVenue,
    moderateVenue,
} from '../controllers/venueController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { uploadVenueMedia } from '../middleware/uploadMiddleware.js';
import { addBlockedDate, removeBlockedDate } from '../controllers/bookingController.js';

const router = Router();

router.get('/', getVenues);
router.get('/mine', protect, authorize('host', 'admin'), getMyVenues);
router.get('/:id', getVenueById);

router.post('/', protect, authorize('host', 'admin'), uploadVenueMedia, createVenue);
router.put('/:id', protect, authorize('host', 'admin'), uploadVenueMedia, updateVenue);
router.patch('/:id', protect, authorize('host', 'admin'), uploadVenueMedia, updateVenue);
router.post(
    '/:id/media',
    protect,
    authorize('host', 'admin'),
    uploadVenueMedia,
    uploadVenueMediaHandler
);
router.delete('/:id', protect, authorize('host', 'admin'), deleteVenue);

router.patch('/:id/moderate', protect, authorize('admin'), moderateVenue);

router.post('/:id/blocks', protect, authorize('host', 'admin'), addBlockedDate);
router.delete('/:id/blocks/:index', protect, authorize('host', 'admin'), removeBlockedDate);

export default router;