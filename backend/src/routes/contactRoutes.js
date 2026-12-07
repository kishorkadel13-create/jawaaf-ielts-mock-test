import { Router } from 'express';
import { submitContactMessage } from '../controllers/contactController.js';

const router = Router();

// Public contact form submission route
router.post('/', submitContactMessage);

export default router;
