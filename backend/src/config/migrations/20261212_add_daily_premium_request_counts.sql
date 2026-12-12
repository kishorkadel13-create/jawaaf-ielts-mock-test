-- Add premium request counts to each registration-date row.
-- Students are grouped by their original profiles.created_at Nepal date;
-- request status uses their latest access_requests row.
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
  v_prev_month_end := LEAST(v_prev_month_start + (v_period_days - 1), (v_month_start - 1));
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
  latest_requests AS MATERIALIZED (
    SELECT DISTINCT ON (ar.user_id) ar.user_id, ar.status
    FROM public.access_requests ar
    JOIN public.profiles p ON p.id = ar.user_id AND p.role = 'student'
    ORDER BY ar.user_id, ar.requested_at DESC NULLS LAST, ar.id DESC
  ),
  request_daily AS (
    SELECT
      (p.created_at AT TIME ZONE 'Asia/Kathmandu')::date AS registration_date,
      COUNT(*)::integer AS premium_requests,
      (COUNT(*) FILTER (WHERE lr.status = 'approved'))::integer AS premium_requests_approved,
      (COUNT(*) FILTER (WHERE lr.status = 'pending'))::integer AS premium_requests_pending,
      (COUNT(*) FILTER (WHERE lr.status = 'rejected'))::integer AS premium_requests_rejected
    FROM latest_requests lr
    JOIN public.profiles p ON p.id = lr.user_id
    WHERE p.role = 'student' AND p.created_at IS NOT NULL
    GROUP BY (p.created_at AT TIME ZONE 'Asia/Kathmandu')::date
  ),
  daily AS (
    SELECT
      dates.day::date AS registration_date,
      COUNT(r.student_id)::integer AS total_registrations,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'approved'))::integer AS approved,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'pending'))::integer AS pending,
      (COUNT(r.student_id) FILTER (WHERE r.approval_status = 'rejected'))::integer AS rejected,
      COALESCE(rd.premium_requests, 0) AS premium_requests,
      COALESCE(rd.premium_requests_approved, 0) AS premium_requests_approved,
      COALESCE(rd.premium_requests_pending, 0) AS premium_requests_pending,
      COALESCE(rd.premium_requests_rejected, 0) AS premium_requests_rejected
    FROM generate_series(v_safe_start, v_safe_end, interval '1 day') dates(day)
    LEFT JOIN registrations r ON r.registered_on = dates.day::date
    LEFT JOIN request_daily rd ON rd.registration_date = dates.day::date
    GROUP BY dates.day, rd.premium_requests, rd.premium_requests_approved,
      rd.premium_requests_pending, rd.premium_requests_rejected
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
    'premium_requests_total', (SELECT COUNT(*)::integer FROM latest_requests),
    'premium_requests_approved', (SELECT COUNT(*)::integer FROM latest_requests WHERE status = 'approved'),
    'premium_requests_pending', (SELECT COUNT(*)::integer FROM latest_requests WHERE status = 'pending'),
    'premium_requests_rejected', (SELECT COUNT(*)::integer FROM latest_requests WHERE status = 'rejected'),
    'daily', COALESCE((SELECT jsonb_agg(to_jsonb(daily) ORDER BY registration_date DESC) FROM daily), '[]'::jsonb),
    'timezone', 'Asia/Kathmandu',
    'today_date', v_today
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_registration_analytics(DATE, DATE) TO service_role;
NOTIFY pgrst, 'reload schema';
