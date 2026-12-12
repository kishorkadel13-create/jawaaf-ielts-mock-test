-- Correct the analytics row source to use only the same public profile tables
-- as the working admin student endpoints. Auth metadata is enriched by the
-- backend Auth Admin API; SQL must not query auth.users as service_role.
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
    COALESCE(NULLIF(p.full_name, ''), 'Student'),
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

NOTIFY pgrst, 'reload schema';
