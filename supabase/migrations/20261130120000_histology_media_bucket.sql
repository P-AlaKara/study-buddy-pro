-- Histology Lab micrographs (WebP derivatives) move out of the repository into
-- Supabase Storage. Public so students' browsers can load them directly from
-- the storage CDN; objects are written only by scripts/histology/upload-media.ts
-- with the secret key, so no insert/update/delete policy is granted.
--
-- Object keys are versioned (<asset-id>/v<version>/<size>.webp): a changed image
-- always gets a new key, so objects are uploaded with a one-year cache lifetime.
-- The largest derivative is ~3 MB (a 12-megapixel full-resolution frame).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'histology',
  'histology',
  true,
  15728640,
  ARRAY['image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
