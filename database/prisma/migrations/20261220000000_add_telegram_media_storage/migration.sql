-- Additive migration: enables Telegram-group media storage without touching
-- existing rows, tables or local/R2 media.
ALTER TYPE "StorageProvider" ADD VALUE IF NOT EXISTS 'TELEGRAM';

ALTER TABLE "media_files"
  ADD COLUMN IF NOT EXISTS "telegram_chat_id" TEXT,
  ADD COLUMN IF NOT EXISTS "telegram_file_id" TEXT,
  ADD COLUMN IF NOT EXISTS "telegram_message_id" INTEGER,
  ADD COLUMN IF NOT EXISTS "telegram_unique_file_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "media_files_telegram_file_id_key" ON "media_files"("telegram_file_id");
CREATE INDEX IF NOT EXISTS "media_files_telegram_file_id_idx" ON "media_files"("telegram_file_id");
