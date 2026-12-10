CREATE TABLE IF NOT EXISTS public.student_result_stories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  public_name TEXT NOT NULL,
  exam_type TEXT NOT NULL DEFAULT 'Academic'
    CHECK (exam_type IN ('Academic', 'General Training')),
  test_date DATE,
  overall_band NUMERIC(2,1) NOT NULL CHECK (overall_band BETWEEN 0 AND 9 AND overall_band * 2 = TRUNC(overall_band * 2)),
  listening_band NUMERIC(2,1) CHECK (listening_band BETWEEN 0 AND 9 AND listening_band * 2 = TRUNC(listening_band * 2)),
  reading_band NUMERIC(2,1) CHECK (reading_band BETWEEN 0 AND 9 AND reading_band * 2 = TRUNC(reading_band * 2)),
  writing_band NUMERIC(2,1) CHECK (writing_band BETWEEN 0 AND 9 AND writing_band * 2 = TRUNC(writing_band * 2)),
  speaking_band NUMERIC(2,1) CHECK (speaking_band BETWEEN 0 AND 9 AND speaking_band * 2 = TRUNC(speaking_band * 2)),
  student_quote TEXT,
  original_trf_path TEXT,
  public_trf_image_path TEXT,
  source_verified BOOLEAN NOT NULL DEFAULT FALSE,
  consent_to_publish BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT student_result_stories_publish_requirements
    CHECK (NOT is_published OR (source_verified AND consent_to_publish))
);

-- Keep the original report private; only a separately redacted image is public.
ALTER TABLE public.student_result_stories
  ADD COLUMN IF NOT EXISTS original_trf_path TEXT,
  ADD COLUMN IF NOT EXISTS public_trf_image_path TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('student-result-trfs', 'student-result-trfs', FALSE, 12582912, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('student-result-public-images', 'student-result-public-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Access is mediated by the authenticated admin API using the service role.
-- Public bucket allows reads only; writes still go through the admin API.
DROP POLICY IF EXISTS "Public can view published redacted IELTS result images" ON storage.objects;
CREATE POLICY "Public can view published redacted IELTS result images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'student-result-public-images');

CREATE INDEX IF NOT EXISTS idx_student_result_stories_public_order
  ON public.student_result_stories(is_published, source_verified, consent_to_publish, display_order, test_date DESC);

ALTER TABLE public.student_result_stories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Published verified student stories are readable" ON public.student_result_stories;
CREATE POLICY "Published verified student stories are readable"
  ON public.student_result_stories
  FOR SELECT
  USING (is_published = TRUE AND source_verified = TRUE AND consent_to_publish = TRUE);

DROP POLICY IF EXISTS "Admins manage student result stories" ON public.student_result_stories;
CREATE POLICY "Admins manage student result stories"
  ON public.student_result_stories
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );
