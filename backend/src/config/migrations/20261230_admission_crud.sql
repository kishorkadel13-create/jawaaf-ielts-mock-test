-- Apply after 20261229_jawaaf_admissions. Archived numbers stay unique and restorable.
BEGIN;
ALTER TABLE public.jawaaf_admissions DROP CONSTRAINT jawaaf_admissions_status_check,
  ADD CONSTRAINT jawaaf_admissions_status_check CHECK (status IN ('awaiting_registration','verified','archived'));
ALTER TABLE public.jawaaf_admission_audit DROP CONSTRAINT jawaaf_admission_audit_action_check,
  ADD CONSTRAINT jawaaf_admission_audit_action_check CHECK (action IN ('created','updated','verified','archived','restored'));

CREATE OR REPLACE FUNCTION public.change_jawaaf_admission(
  p_actor uuid, p_id uuid, p_action text, p_version timestamptz, p_fields jsonb
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  previous public.jawaaf_admissions%ROWTYPE;
  changed public.jawaaf_admissions%ROWTYPE;
  staff_role text;
BEGIN
  SELECT role INTO staff_role FROM public.profiles WHERE id = p_actor
    AND (role IN ('admin','super_admin') OR (role = 'front_desk' AND front_desk_active)) FOR SHARE;
  IF NOT FOUND THEN RETURN 'forbidden'; END IF;
  SELECT * INTO previous FROM public.jawaaf_admissions WHERE id = p_id
    AND (staff_role <> 'front_desk' OR created_by = p_actor) FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF previous.updated_at IS DISTINCT FROM p_version OR previous.linked_user_id IS NOT NULL
     OR previous.status <> (CASE WHEN p_action = 'restore' THEN 'archived' ELSE 'awaiting_registration' END)
  THEN RETURN 'conflict'; END IF;

  IF p_action = 'edit' THEN
    UPDATE public.jawaaf_admissions SET full_name = p_fields->>'full_name',
      normalized_phone = p_fields->>'normalized_phone', course_type = p_fields->>'course_type',
      admission_date = (p_fields->>'admission_date')::date, updated_at = now()
      WHERE id = p_id RETURNING * INTO changed;
  ELSIF p_action IN ('archive','restore') THEN
    UPDATE public.jawaaf_admissions SET status = CASE WHEN p_action = 'archive'
      THEN 'archived' ELSE 'awaiting_registration' END, updated_at = now()
      WHERE id = p_id RETURNING * INTO changed;
  ELSE RETURN 'forbidden';
  END IF;

  IF p_action = 'archive' OR previous.normalized_phone <> changed.normalized_phone THEN
    UPDATE public.jawaaf_admission_claims SET token_hash = '', expires_at = now(),
      issued_at = now() - interval '61 seconds' WHERE admission_id = p_id;
  END IF;
  INSERT INTO public.jawaaf_admission_audit(admission_id,actor_id,action,details)
    VALUES (p_id,p_actor,CASE p_action WHEN 'edit' THEN 'updated' WHEN 'archive' THEN 'archived' ELSE 'restored' END,
      jsonb_build_object('before',to_jsonb(previous),'after',to_jsonb(changed)));
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.change_jawaaf_admission(uuid,uuid,text,timestamptz,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_jawaaf_admission(uuid,uuid,text,timestamptz,jsonb) TO service_role;
COMMIT;
