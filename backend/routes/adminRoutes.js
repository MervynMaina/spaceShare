import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
    getDashboardStats,
    getAllUsers,
    toggleUserSuspension,
    getAllVenuesAdmin,
    toggleVenueApproval,
    getBookingsAdmin,
    getAllTransactions,
} from '../controllers/adminController.js';

const router = express.Router();

// Every admin route requires auth + admin role
router.use(protect, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/users', getAllUsers);
router.patch('/users/:id/suspend', toggleUserSuspension);
router.get('/venues', getAllVenuesAdmin);
router.patch('/venues/:id/approve', toggleVenueApproval);
router.get('/bookings', getBookingsAdmin);
router.get('/transactions', getAllTransactions);

export default router;