-- Speaking Bookings Table for Online IELTS Speaking Exams
CREATE TABLE IF NOT EXISTS public.speaking_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  student_phone TEXT,
  booking_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent double-booking the same date & time slot (unless cancelled)
CREATE UNIQUE INDEX IF NOT EXISTS idx_speaking_bookings_unique_slot
  ON public.speaking_bookings (booking_date, time_slot)
  WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_speaking_bookings_user_id
  ON public.speaking_bookings (user_id);
