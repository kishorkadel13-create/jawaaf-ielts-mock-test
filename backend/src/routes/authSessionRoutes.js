import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/authMiddleware.js';
import {
  allowUnclaimedStudentSession,
  claimStudentLoginSession,
  getCurrentLoginSession,
  revokeOwnStudentLoginSession
} from '../controllers/authSessionController.js';

const router = Router();
router.use((req, _res, next) => { req.allowUnverifiedPhone = true; next(); });

router.post('/session/claim', allowUnclaimedStudentSession, authMiddleware, rateLimit({
  windowMs: 60_000,
  limit: 10,
  keyGenerator: req => `login-claim:${req.user.id}`,
  standardHeaders: true,
  legacyHeaders: false
}), claimStudentLoginSession);
router.get('/session', authMiddleware, getCurrentLoginSession);
router.delete('/session', authMiddleware, revokeOwnStudentLoginSession);

export default router;
