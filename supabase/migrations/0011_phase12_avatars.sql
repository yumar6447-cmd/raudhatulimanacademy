-- Phase 12: Add avatar_url on profiles for Staff, Parent, and Student profile pictures
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- Ensure school-assets bucket exists and is public for avatars/logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;
