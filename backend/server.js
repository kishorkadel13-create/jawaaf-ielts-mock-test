import express from 'express';
import { compressLists } from './src/middleware/compressLists.js';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '127.0.0.1';
// Vercel overwrites X-Forwarded-For with the caller's public IP. Trust its
// single proxy hop so IP-based limits don't accidentally bucket every visitor
// under the function runtime's socket address.
if (process.env.VERCEL) app.set('trust proxy', 1);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const audioDirectory = process.env.AUDIO_DIR
  ? path.resolve(process.env.AUDIO_DIR)
  : path.resolve(__dirname, '..', 'audio');

// Security Middlewares
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  credentials: true
}));

// Rate limiting is useful in production, but local CMS editing can make many
// autosave/refresh calls while building a test.
if (process.env.NODE_ENV === 'production') {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    // Each video seek/range fetch is already guarded by a session cookie and
    // its own failed-request limiter. Excluding media chunks prevents normal
    // watching from exhausting the general API quota.
    skip: req => /^\/api\/courses\/lessons\/[^/]+\/video$/.test(String(req.originalUrl || '').split('?')[0]),
    message: {
      error: 'TooManyRequests',
      message: 'Too many API requests from this network. Please wait a few minutes and try again.'
    }
  });
  app.use('/api/', limiter);
}

// Request parsing & logging
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
morgan.token('safe-url', req => String(req.originalUrl || req.url || '')
  .replace(/([?&]session=)[^&]*/gi, '$1[redacted]')
  .replace(/(\/courses\/playback\/)[0-9a-f-]{36}(?=\/heartbeat|$)/gi, '$1[redacted]')
  .replace(/(\/course-playback-sessions\/)[0-9a-f-]{36}(?=\/|$)/gi, '$1[redacted]'));
app.use(morgan(':method :safe-url :status :response-time ms'));

// Static files for uploads (fallback)
app.use('/uploads', express.static('uploads'));
app.use('/audio', express.static(audioDirectory, {
  acceptRanges: true,
  etag: true,
  immutable: true,
  maxAge: '30d',
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

import testRoutes from './src/routes/testRoutes.js';
import adminRoutes from './src/routes/adminRoutes.js';
import homepageMediaRoutes from './src/routes/homepageMediaRoutes.js';
import accessRoutes from './src/routes/accessRoutes.js';
import attemptRoutes from './src/routes/attemptRoutes.js';
import courseRoutes from './src/routes/courseRoutes.js';
import tfngMasteryRoutes from './src/routes/tfngMasteryRoutes.js';
import notificationRoutes from './src/routes/notificationRoutes.js';
import visaPromotionRoutes from './src/routes/visaPromotionRoutes.js';
import speakingRoutes from './src/routes/speakingRoutes.js';
import contactRoutes from './src/routes/contactRoutes.js';
import studentResultRoutes from './src/routes/studentResultRoutes.js';
import publicStudentResultRoutes from './src/routes/publicStudentResultRoutes.js';
import authSessionRoutes from './src/routes/authSessionRoutes.js';
import phoneVerificationRoutes from './src/routes/phoneVerificationRoutes.js';
import admissionsRoutes from './src/routes/admissionsRoutes.js';
import hootyRoutes from './src/routes/hootyRoutes.js';
import { finalizeExpiredListeningAttempts } from './src/controllers/listeningAttemptController.js';

// Base Status Route
app.get('/api/status', (req, res) => {
  res.status(200).json({
    status: 'online',
    message: 'Jawaaf IELTS Lab API is operating securely.',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Called by the durable Supabase Cron schedule. The controller requires the
// backend-only CRON_SECRET and processes only expired, standalone Listening attempts.
app.get('/api/cron/listening-finalize', finalizeExpiredListeningAttempts);

app.get([
  '/api/tests', '/api/attempts/history', '/api/courses', '/api/courses/today-goals',
  '/api/notifications', '/api/visa-promotions/notices',
], compressLists);

// Register API Route Handlers
app.use('/api/tests', testRoutes);
app.use('/api/auth', authSessionRoutes);
app.use('/api/phone-verification', phoneVerificationRoutes);
app.use('/api/admissions', admissionsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/homepage', homepageMediaRoutes);
app.use('/api/admin/student-results', studentResultRoutes);
app.use('/api/student-results', publicStudentResultRoutes);
app.use('/api/access', accessRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/mastery/tfng', tfngMasteryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/visa-promotions', visaPromotionRoutes);
app.use('/api/speaking', speakingRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/hooty', hootyRoutes);

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.stack);
  res.status(err.status || 500).json({
    error: err.name || 'InternalServerError',
    message: err.message || 'An unexpected error occurred on our servers.',
    timestamp: new Date().toISOString()
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`🚀 Jawaaf IELTS Lab Server running securely on http://${HOST}:${PORT}`);
  });
}

export default app;
