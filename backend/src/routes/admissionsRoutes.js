import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createHash, randomBytes } from 'node:crypto';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { supabaseAdmin } from '../config/supabase.js';
import { normalizedNepalPhone } from '../utils/admissionPhone.js';

const router = Router();
const digest = value => createHash('sha256').update(value).digest('hex');
const normalizedPhone = normalizedNepalPhone;
const isAdmin = role => role === 'admin' || role === 'super_admin';
const staff = (req, res, next) => {
  if (!isAdmin(req.user.role) && req.user.role !== 'front_desk') return res.status(403).json({ message: 'Staff access required.' });
  if (req.user.role === 'front_desk' && !req.user.front_desk_active) return res.status(403).json({ message: 'Staff account is inactive.' });
  next();
};
const admin = (req, res, next) => isAdmin(req.user.role) ? next() : res.status(403).json({ message: 'Admin access required.' });
const auth = [(req, _res, next) => { req.allowUnverifiedPhone = true; next(); }, authMiddleware];
const safeText = (value, max = 120) => String(value || '').trim().slice(0, max);
const phoneLookupLimit = rateLimit({ windowMs: 15 * 60_000, limit: 12, standardHeaders: true, legacyHeaders: false });

router.post('/eligibility', phoneLookupLimit, async (req, res) => {
  const phone = normalizedPhone(req.body?.phone);
  if (!phone) return res.status(400).json({ message: 'Enter a valid Nepali mobile number.' });
  const token = randomBytes(32).toString('base64url');
  const { data, error } = await supabaseAdmin.rpc('reserve_jawaaf_claim', { p_phone: phone, p_hash: digest(token) });
  if (error) {
    console.error('Admission eligibility failed:', error.code || 'unknown');
    return res.status(503).json({ message: 'Admission verification is temporarily unavailable.' });
  }
  if (data !== 'ready') return res.status(404).json({ message: "We couldn't verify your Jawaaf admission. Please check the number used at reception or contact Jawaaf." });
  // This token is only a pending claim. Verified status still requires the existing SMS check after signup.
  return res.json({ eligible: true, phone, claimToken: token });
});

router.get('/records', auth, staff, async (req, res) => {
  const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 20;
  let query = supabaseAdmin.from('jawaaf_admissions').select('*', { count: 'exact' });
  if (req.user.role === 'front_desk') query = query.eq('created_by', req.user.id);
  if (['awaiting_registration', 'verified', 'archived'].includes(req.query.status)) query = query.eq('status', req.query.status);
  else query = query.neq('status', 'archived');
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || ''))) query = query.eq('admission_date', req.query.date);
  const search = safeText(req.query.search, 70).replace(/[^\p{L}\p{N} ]/gu, '').trim();
  if (search) query = query.or(`full_name.ilike.%${search}%,normalized_phone.ilike.%${search}%`);
  const { data, count, error } = await query.order('created_at', { ascending: false }).range((page - 1) * limit, page * limit - 1);
  if (error) return res.status(503).json({ message: 'Could not load admissions.' });
  const ids = [...new Set((data || []).map(record => record.created_by))];
  const { data: creators, error: creatorError } = ids.length
    ? await supabaseAdmin.from('profiles').select('id,full_name').in('id', ids)
    : { data: [], error: null };
  if (creatorError) return res.status(503).json({ message: 'Could not load admission staff details.' });
  const names = new Map((creators || []).map(person => [person.id, person.full_name]));
  res.json({ records: (data || []).map(record => ({ ...record, created_by_name: names.get(record.created_by) || 'Staff' })), total: count || 0, page, pageSize: limit });
});

router.get('/stats', auth, staff, async (req, res) => {
  const admissions = () => {
    let q = supabaseAdmin.from('jawaaf_admissions').select('id', { count: 'exact', head: true });
    if (req.user.role === 'front_desk') q = q.eq('created_by', req.user.id);
    return q.neq('status', 'archived');
  };
  const total = await admissions();
  const verified = await admissions().eq('status', 'verified');
  const awaiting = await admissions().eq('status', 'awaiting_registration');
  if (total.error || verified.error || awaiting.error) return res.status(503).json({ message: 'Could not load admission statistics.' });
  const result = { totalAdmissions: total.count || 0, verifiedStudents: verified.count || 0, awaitingRegistration: awaiting.count || 0 };
  if (isAdmin(req.user.role)) {
    const external = await supabaseAdmin.from('jawaaf_student_classifications').select('user_id', { count: 'exact', head: true }).eq('kind', 'external_self_declared');
    const platform = await supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student');
    if (external.error || platform.error) return res.status(503).json({ message: 'Could not load registration statistics.' });
    result.externalStudents = external.count || 0;
    result.totalRegisteredStudents = platform.count || 0;
  }
  res.json(result);
});

router.post('/records', auth, staff, async (req, res) => {
  const phone = normalizedPhone(req.body?.phone);
  const fullName = safeText(req.body?.fullName);
  const courseType = safeText(req.body?.courseType, 80) || null;
  const date = req.body?.admissionDate;
  if (!phone || fullName.length < 2 || (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return res.status(400).json({ message: 'Enter a valid name, mobile number and admission date.' });
  }
  const payload = { full_name: fullName, normalized_phone: phone, course_type: courseType, created_by: req.user.id };
  if (date) payload.admission_date = date;
  const { data, error } = await supabaseAdmin.from('jawaaf_admissions').insert(payload).select().single();
  if (error?.code === '23505') return res.status(409).json({ message: 'This mobile number already has an admission. Check active and archived records.' });
  if (error) return res.status(503).json({ message: 'Could not add this admission.' });
  await supabaseAdmin.from('jawaaf_admission_audit').insert({ admission_id: data.id, actor_id: req.user.id, action: 'created' });
  res.status(201).json(data);
});

router.patch('/records/:id', auth, staff, async (req, res) => {
  const { action, version, admissionDate } = req.body || {};
  if (!['edit', 'archive', 'restore'].includes(action) || typeof version !== 'string' || !Number.isFinite(Date.parse(version))) {
    return res.status(400).json({ message: 'Refresh the admissions list and try again.' });
  }
  const fields = {};
  if (action === 'edit') {
    fields.full_name = safeText(req.body.fullName);
    fields.normalized_phone = normalizedPhone(req.body.phone);
    fields.course_type = safeText(req.body.courseType, 80) || null;
    fields.admission_date = admissionDate;
    if (fields.full_name.length < 2 || !fields.normalized_phone || !/^\d{4}-\d{2}-\d{2}$/.test(admissionDate)) {
      return res.status(400).json({ message: 'Enter a valid name, mobile number and admission date.' });
    }
  }
  const { data, error } = await supabaseAdmin.rpc('change_jawaaf_admission', {
    p_actor: req.user.id, p_id: req.params.id, p_action: action, p_version: version, p_fields: fields
  });
  if (error?.code === '23505') return res.status(409).json({ message: 'Number already used. Check active and archived admissions.' });
  if (error) return res.status(503).json({ message: 'Could not update admission.' });
  if (data === 'forbidden') return res.status(403).json({ message: 'Staff access required.' });
  if (data === 'missing') return res.status(404).json({ message: 'Admission not found.' });
  if (data !== 'ok') return res.status(409).json({ message: 'Admission changed or is verified. Refresh the list.' });
  res.json({ success: true });
});

router.get('/audit/:id', auth, admin, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('jawaaf_admission_audit').select('*').eq('admission_id', req.params.id).order('occurred_at', { ascending: false }).limit(50);
  if (error) return res.status(503).json({ message: 'Could not load audit history.' });
  res.json(data);
});

router.get('/staff', auth, admin, async (_req, res) => {
  const { data, error } = await supabaseAdmin.from('profiles').select('id,full_name,email,front_desk_active').eq('role', 'front_desk').order('full_name');
  if (error) return res.status(503).json({ message: 'Could not load staff accounts.' });
  res.json(data);
});

router.post('/staff', auth, admin, async (req, res) => {
  const fullName = safeText(req.body?.fullName);
  const email = safeText(req.body?.email, 254).toLowerCase();
  const password = String(req.body?.password || '');
  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12) {
    return res.status(400).json({ message: 'Enter a name, valid email and password of at least 12 characters.' });
  }
  const { data: created, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  if (error) return res.status(409).json({ message: error.message });
  const { error: profileError } = await supabaseAdmin.from('profiles').update({ role: 'front_desk', full_name: fullName, front_desk_active: true }).eq('id', created.user.id);
  if (profileError) return res.status(503).json({ message: 'Account created, but staff activation failed. Contact an administrator to reconcile it.' });
  res.status(201).json({ id: created.user.id, email, full_name: fullName, front_desk_active: true });
});

router.patch('/staff/:id', auth, admin, async (req, res) => {
  if (typeof req.body?.active !== 'boolean') return res.status(400).json({ message: 'Active status is required.' });
  const { data, error } = await supabaseAdmin.from('profiles').update({ front_desk_active: req.body.active }).eq('id', req.params.id).eq('role', 'front_desk').select('id,full_name,email,front_desk_active').maybeSingle();
  if (error) return res.status(503).json({ message: 'Could not update staff account.' });
  if (!data) return res.status(404).json({ message: 'Front Desk account not found.' });
  res.json(data);
});

export default router;
