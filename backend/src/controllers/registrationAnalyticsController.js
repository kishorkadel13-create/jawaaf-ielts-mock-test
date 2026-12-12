import { supabaseAdmin } from '../config/supabase.js';

const isIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

const handleRpcError = (res, error, fallback) => {
  const missingRpc = error?.code === '42883'
    || error?.code === 'PGRST202'
    || /could not find the function|schema cache|admin_registration_(analytics|students_for_date|students_for_range|student_rows).*does not exist/i.test(`${error?.message || ''} ${error?.details || ''}`);
  if (missingRpc) {
    console.error('Registration analytics RPC is unavailable:', { code: error?.code, message: error?.message, details: error?.details });
    return res.status(503).json({
      error: 'AnalyticsFunctionUnavailable',
      message: 'Analytics database function is not visible to this API. Check that the migration was run on the Supabase project configured for this app; if it was, refresh the Supabase API schema cache.',
    });
  }
  if (error?.code === 'P0001' || error?.code === '22007') {
    return res.status(400).json({ error: 'InvalidRequest', message: error.message });
  }
  console.error('Registration analytics query failed:', error);
  return res.status(500).json({ error: 'RegistrationAnalyticsError', message: fallback, diagnosticCode: error?.code || 'UNKNOWN' });
};

// Keep profile analytics in public.profiles; enrich contact metadata through
// Supabase's supported Auth Admin API instead of selecting auth.users in SQL.
const addStudentMetadata = async (result) => {
  const students = result?.students;
  if (!Array.isArray(students) || students.length === 0) return result;
  const ids = students.map(student => student.id);
  const requestsPromise = supabaseAdmin.from('access_requests')
      .select('user_id, status, requested_at')
      .in('user_id', ids)
      .order('requested_at', { ascending: false });
  const authUserById = new Map();
  for (let index = 0; index < ids.length; index += 10) {
    const batch = await Promise.all(ids.slice(index, index + 10).map(id => supabaseAdmin.auth.admin.getUserById(id)));
    for (const { data, error } of batch) {
      if (error) throw error;
      if (data?.user) authUserById.set(data.user.id, data.user);
    }
  }
  const { data: requests, error: requestsError } = await requestsPromise;
  if (requestsError) throw requestsError;

  const latestRequestById = new Map();
  (requests || []).forEach(request => {
    if (!latestRequestById.has(request.user_id)) latestRequestById.set(request.user_id, request);
  });
  return {
    ...result,
    students: students.map(student => {
      const metadata = authUserById.get(student.id)?.user_metadata || {};
      const request = latestRequestById.get(student.id) || null;
      return {
        ...student,
        phone: metadata.phone || null,
        target_score: metadata.target_score || metadata.targetScore || null,
        target_country: metadata.interested_country || metadata.target_country || metadata.targetCountry || null,
        access_request_status: request?.status || null,
      };
    }),
  };
};

export const getRegistrationAnalytics = async (req, res) => {
  const { start, end } = req.query;
  if ((start && !isIsoDate(start)) || (end && !isIsoDate(end))) {
    return res.status(400).json({ error: 'InvalidDate', message: 'Start and end must be valid YYYY-MM-DD dates.' });
  }
  if (start && end && end < start) {
    return res.status(400).json({ error: 'InvalidDateRange', message: 'End date must be on or after start date.' });
  }

  const { data, error } = await supabaseAdmin.rpc('admin_registration_analytics', {
    p_start_date: start || null,
    p_end_date: end || null,
  });
  if (error) return handleRpcError(res, error, 'Registration analytics could not be loaded.');
  return res.status(200).json(data);
};

export const getRegistrationStudentsForDate = async (req, res) => {
  const { date } = req.params;
  if (!isIsoDate(date)) {
    return res.status(400).json({ error: 'InvalidDate', message: 'Date must be a valid YYYY-MM-DD value.' });
  }

  const page = Number.parseInt(req.query.page, 10) || 1;
  const pageSize = Number.parseInt(req.query.pageSize, 10) || 25;
  const search = String(req.query.search || '').slice(0, 200);
  const { data, error } = await supabaseAdmin.rpc('admin_registration_students_for_date', {
    p_date: date,
    p_search: search,
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) return handleRpcError(res, error, 'Registration details could not be loaded.');
  try {
    return res.status(200).json(await addStudentMetadata(data));
  } catch (metadataError) {
    console.error('Registration student metadata lookup failed:', metadataError?.code || 'unknown');
    return res.status(500).json({ error: 'RegistrationMetadataError', message: 'Registration details could not be loaded.', diagnosticCode: metadataError?.code || 'UNKNOWN' });
  }
};

export const getRegistrationStudentsForRange = async (req, res) => {
  const { start, end } = req.query;
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) {
    return res.status(400).json({ error: 'InvalidDateRange', message: 'Provide a valid start and end date.' });
  }
  const page = Number.parseInt(req.query.page, 10) || 1;
  const pageSize = Number.parseInt(req.query.pageSize, 10) || 100;
  const search = String(req.query.search || '').slice(0, 200);
  const { data, error } = await supabaseAdmin.rpc('admin_registration_students_for_range', {
    p_start_date: start,
    p_end_date: end,
    p_search: search,
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) return handleRpcError(res, error, 'Registration records could not be exported.');
  try {
    return res.status(200).json(await addStudentMetadata(data));
  } catch (metadataError) {
    console.error('Registration export metadata lookup failed:', metadataError?.code || 'unknown');
    return res.status(500).json({ error: 'RegistrationMetadataError', message: 'Registration records could not be exported.', diagnosticCode: metadataError?.code || 'UNKNOWN' });
  }
};
