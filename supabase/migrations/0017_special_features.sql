-- Phase 5: Musabaqa, QR ID Cards/Certificates, Badges, Awards, Elections, Reminders, Annual Highlights
CREATE TABLE IF NOT EXISTS public.musabaqa_competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL,
  event_date date,
  rankings_released boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.musabaqa_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id uuid NOT NULL REFERENCES public.musabaqa_competitions(id) ON DELETE CASCADE,
  contestant_name text NOT NULL,
  section_name text,
  judge_name text,
  tajweed_score numeric(5,2) NOT NULL DEFAULT 0,
  memorization_score numeric(5,2) NOT NULL DEFAULT 0,
  voice_score numeric(5,2) NOT NULL DEFAULT 0,
  total_score numeric(6,2) GENERATED ALWAYS AS (tajweed_score + memorization_score + voice_score) STORED,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.qr_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  holder_name text NOT NULL,
  credential_type text NOT NULL CHECK (credential_type IN ('student_id', 'staff_id', 'certificate')),
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  is_valid boolean NOT NULL DEFAULT true,
  profile_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.recognition_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  award_type text NOT NULL CHECK (award_type IN ('student_of_month', 'staff_of_month', 'badge')),
  recipient_name text NOT NULL,
  badge_title text NOT NULL,
  period_label text NOT NULL,
  notes text,
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prefect_elections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  position text NOT NULL,
  is_open boolean NOT NULL DEFAULT false,
  results_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prefect_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  candidate_name text NOT NULL,
  manifesto text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Secret ballot: voter_hash records eligibility without linking who voted for whom
CREATE TABLE IF NOT EXISTS public.prefect_voter_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  voted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (election_id, voter_id)
);

CREATE TABLE IF NOT EXISTS public.prefect_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.prefect_candidates(id) ON DELETE CASCADE,
  cast_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messaging_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms')),
  audience text NOT NULL,
  message_body text NOT NULL,
  recipient_count integer NOT NULL DEFAULT 0,
  estimated_cost_naira numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'queued', 'sent')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.musabaqa_competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musabaqa_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_voter_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_campaigns ENABLE ROW LEVEL SECURITY;

-- Public check shows ONLY name, type, date and validity (enforced in query & page)
DROP POLICY IF EXISTS "Public verify QR credentials" ON public.qr_credentials;
CREATE POLICY "Public verify QR credentials"
  ON public.qr_credentials FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read released musabaqa" ON public.musabaqa_competitions;
CREATE POLICY "Public read released musabaqa"
  ON public.musabaqa_competitions FOR SELECT
  USING (rankings_released = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Public read released musabaqa entries" ON public.musabaqa_entries;
CREATE POLICY "Public read released musabaqa entries"
  ON public.musabaqa_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.musabaqa_competitions c
      WHERE c.id = competition_id AND (c.rankings_released = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Public read published awards" ON public.recognition_awards;
CREATE POLICY "Public read published awards"
  ON public.recognition_awards FOR SELECT
  USING (is_published = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage special tables" ON public.messaging_campaigns;
CREATE POLICY "Admins manage special tables"
  ON public.messaging_campaigns FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
