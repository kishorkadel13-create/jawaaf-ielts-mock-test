import { Router } from 'express';
import { getPublicStudentResults } from '../controllers/studentResultController.js';

const router = Router();
router.get('/', getPublicStudentResults);

export default router;
