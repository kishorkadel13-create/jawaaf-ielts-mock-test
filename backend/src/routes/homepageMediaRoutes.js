import { Router } from 'express';
import { publicGoodAnswers } from '../services/homepageInstructorMedia.js';
const router = Router();
router.get('/good-answers-videos', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store').json(await publicGoodAnswers());
  } catch {
    res.status(503).json({ error: 'Homepage media is temporarily unavailable.' });
  }
});
export default router;
