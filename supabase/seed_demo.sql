-- ============================================================================
-- Raudhatul Iman Academy — Phase 1 Demo Seed (FAKE DATA / PLACEHOLDERS ONLY)
-- Run this AFTER creating demo auth users in Supabase Auth and replacing UUIDs.
-- ============================================================================

INSERT INTO public.academic_sessions (name, is_current)
VALUES ('2026/2027', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.terms (session_id, name, is_current)
SELECT id, 'First'::public.term_name, true
FROM public.academic_sessions
WHERE name = '2026/2027'
ON CONFLICT (session_id, name) DO NOTHING;

-- Sample classes across all 3 sections
INSERT INTO public.classes (section_id, name, level_order)
SELECT id, 'Primary 1', 1 FROM public.sections WHERE slug = 'western'
ON CONFLICT (section_id, name) DO NOTHING;

INSERT INTO public.classes (section_id, name, level_order)
SELECT id, 'Level 1', 1 FROM public.sections WHERE slug = 'islamiyya'
ON CONFLICT (section_id, name) DO NOTHING;

INSERT INTO public.classes (section_id, name, level_order)
SELECT id, 'Halaqah A', 1 FROM public.sections WHERE slug = 'tahfiz'
ON CONFLICT (section_id, name) DO NOTHING;
