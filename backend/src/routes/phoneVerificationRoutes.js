import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { supabaseAdmin } from '../config/supabase.js';
import { approvedPhoneMessage, createPhoneCode, hashPhoneCode } from '../utils/phoneOtp.js';
import { createHash } from 'node:crypto';

const router = Router();
const phonePattern = /^9\d{9}$/;

const hashCode = (userId, code) => hashPhoneCode(userId, code, process.env.PHONE_OTP_HASH_SECRET || '');
const tryClaimAdmission = async req => {
  const claimToken = req.authUser?.user_metadata?.jawaaf_admission_claim;
  if (typeof claimToken !== 'string' || claimToken.length < 32) return false;
  const { data, error } = await supabaseAdmin.rpc('claim_jawaaf_admission', {
    p_user_id: req.user.id,
    p_hash: createHash('sha256').update(claimToken).digest('hex')
  });
  if (error) console.error('Admission claim failed:', error.code || 'unknown');
  return data === 'verified' || data === 'already_verified';
};

const withAuth = [
  (req, _res, next) => { req.allowUnverifiedPhone = true; next(); },
  authMiddleware,
  rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: true, legacyHeaders: false })
];

router.get('/status', withAuth, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Student account required.' });
  const admissionVerified = req.user.phone_verified_at ? await tryClaimAdmission(req) : false;
  res.json({
    required: Boolean(req.user.phone_verification_required),
    verified: Boolean(req.user.phone_verified_at),
    phone: req.user.phone || '',
    admissionVerified
  });
});

router.post('/send', withAuth, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Student account required.' });
  if (!req.user.phone_verification_required) return res.status(400).json({ message: 'Phone verification is not required for this account.' });
  if (req.user.phone_verified_at) return res.json({ verified: true, admissionVerified: await tryClaimAdmission(req) });
  const phone = String(req.body?.phone || '').trim();
  if (!phonePattern.test(phone)) return res.status(400).json({ message: 'Enter a valid 10-digit Nepali mobile number.' });
  if (!process.env.AAKASH_SMS_TOKEN || !process.env.PHONE_OTP_HASH_SECRET) {
    return res.status(503).json({ message: 'Mobile verification is being configured. Please try again later.' });
  }

  const code = createPhoneCode();
  const codeHash = hashCode(req.user.id, code);
  const { data: reservation, error: reserveError } = await supabaseAdmin.rpc('reserve_student_phone_otp', {
    p_user_id: req.user.id, p_phone: phone, p_hash: codeHash
  });
  if (reserveError) {
    console.error('Phone OTP reservation failed:', reserveError.code || 'unknown');
    return res.status(503).json({ message: 'Could not prepare verification code. Please try later.' });
  }
  if (reservation === 'account_missing') return res.status(403).json({ message: 'Student account required.' });
  if (reservation !== 'sent') return res.status(429).json({ message: reservation === 'cooldown'
    ? 'Please wait 60 seconds before requesting another code.'
    : 'Too many codes requested. Please try again later.' });

  try {
    const body = new URLSearchParams({
      auth_token: process.env.AAKASH_SMS_TOKEN,
      to: phone,
      text: approvedPhoneMessage(code)
    });
    const response = await fetch('https://sms.aakashsms.com/sms/v3/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || result.error || !result.data?.valid?.some(item => item.status === 'queued')) {
      throw new Error('SMS gateway did not queue the message');
    }
    return res.json({ sent: true, expiresInSeconds: 300, retryAfterSeconds: 60 });
  } catch (error) {
    console.error('Phone OTP send failed:', error.message);
    await supabaseAdmin.rpc('cancel_student_phone_otp', { p_user_id: req.user.id, p_hash: codeHash });
    return res.status(503).json({ message: 'Could not send SMS. Please try again later.' });
  }
});

router.post('/verify', withAuth, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Student account required.' });
  if (req.user.phone_verified_at) return res.json({ verified: true, admissionVerified: await tryClaimAdmission(req) });
  if (!process.env.PHONE_OTP_HASH_SECRET) return res.status(503).json({ message: 'Mobile verification is being configured.' });
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return res.status(400).json({ message: 'Enter the 6-character code from SMS.' });
  // The database RPC performs the comparison and attempt update atomically.
  const { data: result, error } = await supabaseAdmin.rpc('confirm_student_phone_otp', {
    p_user_id: req.user.id, p_hash: hashCode(req.user.id, code)
  });
  if (error) {
    console.error('Phone OTP verification failed:', error.code || 'unknown');
    return res.status(503).json({ message: 'Could not verify code. Please try later.' });
  }
  if (result === 'verified') {
    return res.json({ verified: true, admissionVerified: await tryClaimAdmission(req) });
  }
  return res.status(400).json({ message: result === 'incorrect' ? 'Incorrect code.'
    : result === 'attempts_exceeded' ? 'Too many incorrect attempts. Request a new code.'
      : result === 'phone_in_use' ? 'This mobile number is already verified on another account.'
      : 'Code expired. Request a new one.' });
});

export default router;
