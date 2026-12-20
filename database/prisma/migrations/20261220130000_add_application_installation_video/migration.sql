-- Additive migration: optional YouTube installation/tutorial video per application.
ALTER TABLE "applications"
  ADD COLUMN IF NOT EXISTS "installation_video_url" TEXT;
