-- Reading-only private notes and text highlights, scoped to an exam attempt.
CREATE TABLE IF NOT EXISTS public.reading_annotations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attempt_id UUID NOT NULL REFERENCES public.user_attempts(id) ON DELETE CASCADE,
  part_id TEXT NOT NULL,
  content_root_id TEXT NOT NULL,
  annotation_type TEXT NOT NULL CHECK (annotation_type IN ('highlight', 'note')),
  selected_text TEXT NOT NULL,
  anchor JSONB NOT NULL DEFAULT '{}'::jsonb,
  note_content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reading_annotations_attempt_created
  ON public.reading_annotations (attempt_id, created_at);

ALTER TABLE public.reading_annotations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Attempt owners manage reading annotations" ON public.reading_annotations;
CREATE POLICY "Attempt owners manage reading annotations" ON public.reading_annotations
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.user_attempts a
    WHERE a.id = reading_annotations.attempt_id AND a.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_attempts a
    WHERE a.id = reading_annotations.attempt_id AND a.user_id = auth.uid()
  ));
