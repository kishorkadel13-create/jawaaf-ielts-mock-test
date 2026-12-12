-- Add efficient, Nepal-time registration reporting over the existing profiles table.
CREATE INDEX IF NOT EXISTS profiles_student_created_at_idx
  ON public.profiles (created_at DESC)
  WHERE role = 'student';

CREATE INDEX IF NOT EXISTS access_requests_user_requested_at_idx
  ON public.access_requests (user_id, requested_at DESC);

CREATE OR REPLACE FUNCTION public.admin_registration_student_rows()
RETURNS TABLE (
  student_id UUID,
  student_name TEXT,
  email TEXT,
  phone TEXT,
  registered_at TIMESTAMPTZ,
  registered_on DATE,
  approval_status TEXT,
  current_package TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    p.id,
    COALESCE(NULLIF(p.full_name, ''), NULLIF(u.raw_user_meta_data->>'full_name', ''), 'Student'),
    p.email,
    NULL::TEXT,
    p.created_at,
    (p.created_at AT TIME ZONE 'Asia/Kathmandu')::date,
    CASE
      WHEN p.has_full_access
        AND (p.premium_access_expires_at IS NULL OR p.premium_access_expires_at > now())
        THEN 'approved'
      WHEN latest_request.status = 'rejected' THEN 'rejected'
      ELSE 'pending'
    END,
    CASE
      WHEN p.has_full_access
        AND (p.premium_access_expires_at IS NULL OR p.premium_access_expires_at > now())
        THEN 'Premium access'
      ELSE 'No active premium access'
    END
  FROM public.profiles p
  LEFT JOIN LATERAL (
    SELECT ar.status
    FROM public.access_requests ar
    WHERE ar.user_id = p.id
    ORDER BY ar.requested_at DESC, ar.id DESC
    LIMIT 1
  ) latest_request ON TRUE
  WHERE p.role = 'student'
    AND p.created_at IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.admin_registration_analytics(
  p_start_date DATE,
  p_end_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'Asia/Kathmandu')::date;
  v_month_start DATE;
  v_prev_month_start DATE;
  v_prev_month_end DATE;
  v_period_days INTEGER;
  v_safe_start DATE;
  v_safe_end DATE;
  v_result JSONB;
BEGIN
  v_month_start := date_trunc('month', v_today::timestamp)::date;
  v_prev_month_start := (v_month_start - interval '1 month')::date;
  v_period_days := extract(day FROM v_today)::integer;
  v_prev_month_end := LEAST(
    v_prev_month_start + (v_period_days - 1),
    (v_month_start - 1)
  );
  v_safe_start := COALESCE(p_start_date, v_today - 6);
  v_safe_end := COALESCE(p_end_date, v_today);

  IF v_safe_end < v_safe_start THEN
    RAISE EXCEPTION 'End date must be on or after start date';
  END IF;
  IF v_safe_end - v_safe_start > 365 THEN
    RAISE EXCEPTION 'Date range cannot exceed 366 days';
  END IF;

  WITH registrations AS MATERIALIZED (
    SELECT * FROM public.admin_registration_student_rows()
  ),
  daily AS (
    SELECT
      dates.day::date AS registration_date,
      COUNT(r.student_id)::integer AS total_registrations,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'approved'))::integer AS approved,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'pending'))::integer AS pending,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'rejected'))::integer AS rejected
    FROM generate_series(v_safe_start, v_safe_end, interval '1 day') dates(day)
    LEFT JOIN registrations r ON r.registered_on = dates.day::date
    GROUP BY dates.day
  )
  SELECT jsonb_build_object(
    'today', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on = v_today),
    'yesterday', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on = v_today - 1),
    'last_7_days', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_today - 6 AND v_today),
    'previous_7_days', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_today - 13 AND v_today - 7),
    'last_30_days', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_today - 29 AND v_today),
    'previous_30_days', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_today - 59 AND v_today - 30),
    'this_month', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_month_start AND v_today),
    'previous_month_equivalent', (SELECT COUNT(*)::integer FROM registrations WHERE registered_on BETWEEN v_prev_month_start AND v_prev_month_end),
    'total_registered_students', (SELECT COUNT(*)::integer FROM registrations),
    'daily', COALESCE((SELECT jsonb_agg(to_jsonb(daily) ORDER BY registration_date DESC) FROM daily), '[]'::jsonb),
    'timezone', 'Asia/Kathmandu',
    'today_date', v_today
  ) INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_registration_students_for_date(
  p_date DATE,
  p_search TEXT DEFAULT '',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 25
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_page INTEGER := GREATEST(COALESCE(p_page, 1), 1);
  v_page_size INTEGER := LEAST(GREATEST(COALESCE(p_page_size, 25), 1), 100);
  v_search TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  IF p_date IS NULL THEN
    RAISE EXCEPTION 'Registration date is required';
  END IF;

  RETURN (
    WITH matches AS MATERIALIZED (
      SELECT *
      FROM public.admin_registration_student_rows() r
      WHERE r.registered_on = p_date
        AND (
          v_search IS NULL
          OR r.student_name ILIKE '%' || v_search || '%'
          OR r.email ILIKE '%' || v_search || '%'
          OR COALESCE(r.phone, '') ILIKE '%' || v_search || '%'
          OR r.student_id::text ILIKE '%' || v_search || '%'
        )
    ),
    page_rows AS (
      SELECT *
      FROM matches
      ORDER BY registered_at ASC, student_id ASC
      LIMIT v_page_size OFFSET ((v_page - 1) * v_page_size)
    )
    SELECT jsonb_build_object(
      'date', p_date,
      'timezone', 'Asia/Kathmandu',
      'page', v_page,
      'page_size', v_page_size,
      'total', (SELECT COUNT(*)::integer FROM matches),
      'students', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', student_id,
          'full_name', student_name,
          'email', email,
          'phone', phone,
          'registered_at', registered_at,
          'approval_status', approval_status,
          'current_package', current_package
        ) ORDER BY registered_at ASC, student_id ASC)
        FROM page_rows
      ), '[]'::jsonb)
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_registration_students_for_range(
  p_start_date DATE,
  p_end_date DATE,
  p_search TEXT DEFAULT '',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 100
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_page INTEGER := GREATEST(COALESCE(p_page, 1), 1);
  v_page_size INTEGER := LEAST(GREATEST(COALESCE(p_page_size, 100), 1), 100);
  v_search TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date OR p_end_date - p_start_date > 365 THEN
    RAISE EXCEPTION 'Provide a valid registration date range of no more than 366 days';
  END IF;

  RETURN (
    WITH matches AS MATERIALIZED (
      SELECT *
      FROM public.admin_registration_student_rows() r
      WHERE r.registered_on BETWEEN p_start_date AND p_end_date
        AND (
          v_search IS NULL
          OR r.student_name ILIKE '%' || v_search || '%'
          OR r.email ILIKE '%' || v_search || '%'
          OR COALESCE(r.phone, '') ILIKE '%' || v_search || '%'
          OR r.student_id::text ILIKE '%' || v_search || '%'
        )
    ),
    page_rows AS (
      SELECT *
      FROM matches
      ORDER BY registered_at ASC, student_id ASC
      LIMIT v_page_size OFFSET ((v_page - 1) * v_page_size)
    )
    SELECT jsonb_build_object(
      'start_date', p_start_date,
      'end_date', p_end_date,
      'timezone', 'Asia/Kathmandu',
      'page', v_page,
      'page_size', v_page_size,
      'total', (SELECT COUNT(*)::integer FROM matches),
      'students', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', student_id,
          'full_name', student_name,
          'email', email,
          'phone', phone,
          'registered_at', registered_at,
          'approval_status', approval_status,
          'current_package', current_package
        ) ORDER BY registered_at ASC, student_id ASC)
        FROM page_rows
      ), '[]'::jsonb)
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_registration_student_rows() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_registration_analytics(DATE, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_registration_students_for_date(DATE, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_registration_students_for_range(DATE, DATE, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_registration_student_rows() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_registration_analytics(DATE, DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_registration_students_for_date(DATE, TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_registration_students_for_range(DATE, DATE, TEXT, INTEGER, INTEGER) TO service_role;
