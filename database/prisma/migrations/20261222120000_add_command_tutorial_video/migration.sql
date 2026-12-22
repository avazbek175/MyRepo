-- Additive migration: optional YouTube tutorial video per command.
ALTER TABLE "commands"
  ADD COLUMN IF NOT EXISTS "tutorial_video_url" TEXT;
