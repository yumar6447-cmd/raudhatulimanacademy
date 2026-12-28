-- Phase 13: Add attachment support for Lesson Records, Homework, and Remarks (Word, PDF, any format)
ALTER TABLE public.class_activities
  ADD COLUMN IF NOT EXISTS attachment_url text,
  ADD COLUMN IF NOT EXISTS attachment_name text;

-- Ensure school-assets bucket exists and is public for downloadable attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;
