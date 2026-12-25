-- ============================================================================
-- Raudhatul Iman Academy — Phase 2 Public Website & CMS Schema
-- ============================================================================

CREATE TABLE public.cms_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  cta_label text,
  cta_href text,
  image_url text,
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  href text NOT NULL,
  location text NOT NULL DEFAULT 'header' CHECK (location IN ('header', 'footer')),
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true
);

CREATE TABLE public.cms_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text,
  body text NOT NULL,
  cover_url text,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  author_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  event_date date NOT NULL,
  location text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('photo', 'video')),
  url text NOT NULL,
  contains_pupil boolean NOT NULL DEFAULT false,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  has_parent_consent boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true
);

CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  subject text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.cms_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (only published items; media enforces parental consent)
CREATE POLICY "banners_public_read" ON public.cms_banners
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "banners_admin_write" ON public.cms_banners
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "pages_public_read" ON public.cms_pages
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "pages_admin_write" ON public.cms_pages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "menus_public_read" ON public.cms_menus
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "menus_admin_write" ON public.cms_menus
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "news_public_read" ON public.cms_news
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "news_admin_write" ON public.cms_news
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "events_public_read" ON public.cms_events
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "events_admin_write" ON public.cms_events
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "media_public_read" ON public.cms_media
  FOR SELECT USING (
    public.is_admin()
    OR (
      is_published = true
      AND (contains_pupil = false OR has_parent_consent = true)
    )
  );
CREATE POLICY "media_admin_write" ON public.cms_media
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "faqs_public_read" ON public.cms_faqs
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "faqs_admin_write" ON public.cms_faqs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "contact_public_insert" ON public.contact_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_admin_read_update" ON public.contact_messages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seed default About & FAQ placeholders so pages work out of the box
INSERT INTO public.cms_pages (slug, title, body, is_published) VALUES
  ('about', 'About Raudhatul Iman Academy',
   '## Our History\n[PLACEHOLDER: Add the history of Raudhatul Iman Academy here via Admin Control Centre.]\n\n## Vision\n[PLACEHOLDER: Add the school vision statement.]\n\n## Mission\n[PLACEHOLDER: Add the school mission statement.]',
   true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.cms_faqs (question, answer, sort_order, is_published) VALUES
  ('Can a student join more than one section?',
   'Yes. A student can join Western Education, Islamiyya, Tahfiz, or any combination under one profile and one combined fee account.',
   1, true),
  ('Which entrepreneurship courses are available?',
   'Starting courses are Shop Maker (₦5,000) and Tailor (₦5,000), with additional courses managed by the school Admin.',
   2, true)
ON CONFLICT DO NOTHING;
