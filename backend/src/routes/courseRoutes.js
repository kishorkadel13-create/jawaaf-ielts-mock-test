import { Router } from 'express';
import {
  getCourseLibrary,
  getCourseTodayGoals,
  getLessonById,
  getLessonQuestions,
  getLessonResourceContent,
  getLessonVideoContent,
  getLessonPlaybackSource,
  recordPlaybackSecurityEvent,
  startLessonPlayback,
  heartbeatLessonPlayback,
  endLessonPlayback,
  createLessonQuestion,
  saveLessonProgress
} from '../controllers/courseController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import rateLimit from 'express-rate-limit';

const router = Router();
const playbackRateLimitHandler = event => (req, res) => {
  recordPlaybackSecurityEvent(req, event, req.params.lessonId || null);
  res.status(429).json({ error: 'PlaybackRateLimited', message: 'Too many playback requests. Please wait a minute and try again.' });
};

const playbackAccountLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  keyGenerator: req => `playback-account:${req.user.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: playbackRateLimitHandler('playback_account_rate_limited')
});
const invalidPlaybackRequestLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: playbackRateLimitHandler('invalid_stream_request_rate_limited')
});

router.get('/lessons/:lessonId/video', invalidPlaybackRequestLimiter, getLessonVideoContent);

router.use(authMiddleware);

router.get('/', getCourseLibrary);
router.get('/today-goals', getCourseTodayGoals);
router.get('/lessons/:lessonId', getLessonById);
router.put('/lessons/:lessonId/progress', saveLessonProgress);
router.post('/lessons/:lessonId/playback', rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: playbackRateLimitHandler('playback_ip_rate_limited')
}), playbackAccountLimiter, startLessonPlayback);
router.get('/lessons/:lessonId/playback-source', playbackAccountLimiter, getLessonPlaybackSource);
router.put('/playback/:sessionId/heartbeat', heartbeatLessonPlayback);
router.delete('/playback/:sessionId', endLessonPlayback);
router.get('/lessons/:lessonId/questions', getLessonQuestions);
router.post('/lessons/:lessonId/questions', createLessonQuestion);
router.get('/resources/:resourceId/content', getLessonResourceContent);

export default router;
