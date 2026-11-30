import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import {
  getSpeakingStatus,
  getBookedSlotsForDate,
  createSpeakingBooking
} from '../controllers/speakingController.js';

const router = Router();

router.use(authMiddleware);

router.get('/status', getSpeakingStatus);
router.get('/slots', getBookedSlotsForDate);
router.post('/book', createSpeakingBooking);

export default router;
