import { supabaseAdmin } from '../config/supabase.js';

const PRIVATE_TRF_BUCKET = 'student-result-trfs';
const PUBLIC_IMAGE_BUCKET = 'student-result-public-images';
const MIME_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const hasExpectedSignature = (file) => {
  const bytes = file.buffer;
  switch (file.mimetype) {
    case 'application/pdf': return bytes.subarray(0, 5).toString() === '%PDF-';
    case 'image/jpeg': return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/png': return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case 'image/webp': return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
    default: return false;
  }
};

const publicImageUrl = (path) => path
  ? supabaseAdmin.storage.from(PUBLIC_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
  : null;

const withAdminDocumentLinks = async (row) => {
  let originalTrfUrl = null;
  if (row.original_trf_path) {
    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_TRF_BUCKET)
      .createSignedUrl(row.original_trf_path, 300);
    if (!error) originalTrfUrl = data?.signedUrl || null;
  }
  return {
    ...row,
    original_trf_url: originalTrfUrl,
    public_trf_image_url: publicImageUrl(row.public_trf_image_path),
  };
};

const removeStoredFiles = async (row) => {
  const privateFiles = row?.original_trf_path ? [row.original_trf_path] : [];
  const publicFiles = row?.public_trf_image_path ? [row.public_trf_image_path] : [];
  if (privateFiles.length) await supabaseAdmin.storage.from(PRIVATE_TRF_BUCKET).remove(privateFiles);
  if (publicFiles.length) await supabaseAdmin.storage.from(PUBLIC_IMAGE_BUCKET).remove(publicFiles);
};

const RESULT_FIELDS = [
  'public_name',
  'exam_type',
  'test_date',
  'overall_band',
  'listening_band',
  'reading_band',
  'writing_band',
  'speaking_band',
  'student_quote',
  'source_verified',
  'consent_to_publish',
  'is_published',
  'display_order',
  'admin_note',
];

const isMissingTable = (error) =>
  error?.code === 'PGRST205' ||
  (error?.code === '42P01' && /student_result_stories/i.test(error?.message || '')) ||
  (/student_result_stories/i.test(error?.message || '') && /schema cache|relation/i.test(error?.message || ''));

const parseBand = (value, field, required = false) => {
  if (value === '' || value === null || value === undefined) {
    if (required) throw new Error(`${field} is required.`);
    return null;
  }
  const score = Number(value);
  if (!Number.isFinite(score) || score < 0 || score > 9 || Math.round(score * 2) !== score * 2) {
    throw new Error(`${field} must be between 0 and 9 in 0.5 increments.`);
  }
  return score;
};

const normalizeStory = (body, adminId, isCreate = false) => {
  const publicName = String(body.public_name || '').trim();
  const examType = String(body.exam_type || 'Academic');
  const testDate = String(body.test_date || '').trim() || null;
  const studentQuote = String(body.student_quote || '').trim();
  const adminNote = String(body.admin_note || '').trim();
  const displayOrder = Number(body.display_order ?? 0);
  const sourceVerified = Boolean(body.source_verified);
  const consentToPublish = Boolean(body.consent_to_publish);
  const isPublished = Boolean(body.is_published);

  if (!publicName || publicName.length > 60) throw new Error('Public name is required (maximum 60 characters).');
  if (!['Academic', 'General Training'].includes(examType)) throw new Error('Choose Academic or General Training.');
  if (testDate && !/^\d{4}-\d{2}-\d{2}$/.test(testDate)) throw new Error('Test date must use YYYY-MM-DD format.');
  if (studentQuote.length > 500) throw new Error('Student quote must be 500 characters or fewer.');
  if (adminNote.length > 1000) throw new Error('Admin note must be 1000 characters or fewer.');
  if (!Number.isInteger(displayOrder)) throw new Error('Display order must be a whole number.');
  if (isPublished && (!sourceVerified || !consentToPublish)) {
    throw new Error('Verify the result and confirm the student consent before publishing.');
  }

  const payload = {
    public_name: publicName,
    exam_type: examType,
    test_date: testDate,
    overall_band: parseBand(body.overall_band, 'Overall band', true),
    listening_band: parseBand(body.listening_band, 'Listening band'),
    reading_band: parseBand(body.reading_band, 'Reading band'),
    writing_band: parseBand(body.writing_band, 'Writing band'),
    speaking_band: parseBand(body.speaking_band, 'Speaking band'),
    student_quote: studentQuote || null,
    source_verified: sourceVerified,
    consent_to_publish: consentToPublish,
    is_published: isPublished,
    display_order: displayOrder,
    admin_note: adminNote || null,
    ...(isCreate ? { created_by: adminId || null } : {}),
  };

  if (sourceVerified && adminId) payload.verified_by = adminId;
  return payload;
};

export const getPublicStudentResults = async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('student_result_stories')
      .select('id, public_name, exam_type, test_date, overall_band, listening_band, reading_band, writing_band, speaking_band, student_quote, public_trf_image_path, display_order')
      .eq('is_published', true)
      .eq('source_verified', true)
      .eq('consent_to_publish', true)
      .order('display_order', { ascending: true })
      .order('overall_band', { ascending: false })
      .order('test_date', { ascending: false })
      .limit(30);

    if (error) {
      if (isMissingTable(error)) return res.status(200).json([]);
      throw error;
    }
    return res.status(200).json((data || []).map((row) => ({
      ...row,
      public_trf_image_url: publicImageUrl(row.public_trf_image_path),
    })));
  } catch (err) {
    console.error('getPublicStudentResults Error:', err);
    return res.status(500).json({ message: 'Could not load student result stories.' });
  }
};

export const getAdminStudentResults = async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('student_result_stories')
      .select('*')
      .order('display_order', { ascending: true })
      .order('overall_band', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      if (isMissingTable(error)) {
        return res.status(503).json({
          message: 'Run backend/src/config/migrations/20260902_create_public_student_results.sql in Supabase, then reload the API schema cache.',
        });
      }
      throw error;
    }
    return res.status(200).json(await Promise.all((data || []).map(withAdminDocumentLinks)));
  } catch (err) {
    console.error('getAdminStudentResults Error:', err);
    return res.status(500).json({ message: err.message || 'Could not load student result stories.' });
  }
};

export const createStudentResult = async (req, res) => {
  try {
    const payload = normalizeStory(req.body, req.user?.id, true);
    const { data, error } = await supabaseAdmin.from('student_result_stories').insert(payload).select('*').single();
    if (error) throw error;
    return res.status(201).json(data);
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Could not save this result.' });
  }
};

export const updateStudentResult = async (req, res) => {
  try {
    const payload = {
      ...normalizeStory(req.body, req.user?.id),
      updated_at: new Date().toISOString(),
    };
    const { data: current, error: readError } = await supabaseAdmin
      .from('student_result_stories')
      .select('public_trf_image_path')
      .eq('id', req.params.resultId)
      .single();
    if (readError) throw readError;
    const retractPublicImage = current.public_trf_image_path && (!payload.is_published || !payload.consent_to_publish);
    if (retractPublicImage) payload.public_trf_image_path = null;
    const { data, error } = await supabaseAdmin
      .from('student_result_stories')
      .update(payload)
      .eq('id', req.params.resultId)
      .select('*')
      .single();
    if (error) throw error;
    if (retractPublicImage) {
      await supabaseAdmin.storage.from(PUBLIC_IMAGE_BUCKET).remove([current.public_trf_image_path]);
    }
    return res.status(200).json(data);
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Could not update this result.' });
  }
};

export const deleteStudentResult = async (req, res) => {
  try {
    const { data: row, error: readError } = await supabaseAdmin
      .from('student_result_stories')
      .select('original_trf_path, public_trf_image_path')
      .eq('id', req.params.resultId)
      .single();
    if (readError) throw readError;
    const { error } = await supabaseAdmin.from('student_result_stories').delete().eq('id', req.params.resultId);
    if (error) throw error;
    await removeStoredFiles(row);
    return res.status(200).json({ message: 'Student result deleted.' });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Could not delete this result.' });
  }
};

export const uploadStudentResultDocuments = async (req, res) => {
  const { resultId } = req.params;
  const original = req.files?.original_trf?.[0];
  const publicCopy = req.files?.public_trf_image?.[0];
  if (!original && !publicCopy) {
    return res.status(400).json({ message: 'Choose the original TRF and/or its redacted public image.' });
  }
  if (publicCopy && req.body.public_copy_redacted !== 'true') {
    return res.status(400).json({ message: 'Confirm that the public image has all sensitive details removed.' });
  }
  if ((original && !hasExpectedSignature(original)) || (publicCopy && !hasExpectedSignature(publicCopy))) {
    return res.status(400).json({ message: 'The selected file contents do not match the supported PDF/image format.' });
  }
  if (publicCopy && publicCopy.size > 5 * 1024 * 1024) {
    return res.status(400).json({ message: 'The redacted public image must be 5 MB or smaller.' });
  }

  try {
    const { data: row, error: readError } = await supabaseAdmin
      .from('student_result_stories')
      .select('id, source_verified, consent_to_publish, is_published, original_trf_path, public_trf_image_path')
      .eq('id', resultId)
      .single();
    if (readError) throw readError;
    if (publicCopy && (!row.source_verified || !row.consent_to_publish || !row.is_published)) {
      return res.status(400).json({ message: 'Verify the result, record student consent, and publish the result before adding a public score report image.' });
    }

    const nextPaths = {};
    if (original) {
      const path = `${resultId}/${Date.now()}-original.${MIME_EXTENSIONS[original.mimetype]}`;
      const { error } = await supabaseAdmin.storage.from(PRIVATE_TRF_BUCKET).upload(path, original.buffer, {
        contentType: original.mimetype,
        upsert: false,
      });
      if (error) throw error;
      nextPaths.original_trf_path = path;
    }
    if (publicCopy) {
      const path = `${resultId}/${Date.now()}-redacted.${MIME_EXTENSIONS[publicCopy.mimetype]}`;
      const { error } = await supabaseAdmin.storage.from(PUBLIC_IMAGE_BUCKET).upload(path, publicCopy.buffer, {
        contentType: publicCopy.mimetype,
        upsert: false,
        cacheControl: '3600',
      });
      if (error) throw error;
      nextPaths.public_trf_image_path = path;
    }

    const { data: updated, error: updateError } = await supabaseAdmin
      .from('student_result_stories')
      .update({ ...nextPaths, updated_at: new Date().toISOString() })
      .eq('id', resultId)
      .select('*')
      .single();
    if (updateError) throw updateError;

    const oldPrivate = original && row.original_trf_path ? [row.original_trf_path] : [];
    const oldPublic = publicCopy && row.public_trf_image_path ? [row.public_trf_image_path] : [];
    if (oldPrivate.length) await supabaseAdmin.storage.from(PRIVATE_TRF_BUCKET).remove(oldPrivate);
    if (oldPublic.length) await supabaseAdmin.storage.from(PUBLIC_IMAGE_BUCKET).remove(oldPublic);

    return res.status(200).json(await withAdminDocumentLinks(updated));
  } catch (err) {
    console.error('uploadStudentResultDocuments Error:', err);
    return res.status(500).json({ message: 'Could not securely store the score report files.' });
  }
};
