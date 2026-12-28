import { Router } from 'express';
import {
    initiatePayment,
    handleDarajaCallback,
    getTransactionStatus,
} from '../controllers/paymentController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/stk-push', protect, initiatePayment);
router.post('/callback', handleDarajaCallback); // intentionally public for Safaricom
router.get('/transactions/:id', protect, getTransactionStatus);

export default router;