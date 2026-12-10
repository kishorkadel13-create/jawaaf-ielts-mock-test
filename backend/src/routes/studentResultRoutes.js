import { Router } from 'express';
import multer from 'multer';
import {
  createStudentResult,
  deleteStudentResult,
  getAdminStudentResults,
  updateStudentResult,
  uploadStudentResultDocuments,
} from '../controllers/studentResultController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 2, fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = file.fieldname === 'original_trf'
      ? ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
      : file.fieldname === 'public_trf_image'
        ? ['image/jpeg', 'image/png', 'image/webp']
        : [];
    if (!allowed.includes(file.mimetype)) return callback(new Error(`Unsupported file type for ${file.fieldname}.`));
    return callback(null, true);
  },
});
const parseDocuments = (req, res, next) => upload.fields([
  { name: 'original_trf', maxCount: 1 },
  { name: 'public_trf_image', maxCount: 1 },
])(req, res, (error) => {
  if (error) return res.status(400).json({ message: error.message || 'The selected files could not be read.' });
  return next();
});

router.use(authMiddleware, adminMiddleware);
router.get('/', getAdminStudentResults);
router.post('/', createStudentResult);
router.post('/:resultId/documents', parseDocuments, uploadStudentResultDocuments);
router.put('/:resultId', updateStudentResult);
router.delete('/:resultId', deleteStudentResult);

export default router;
