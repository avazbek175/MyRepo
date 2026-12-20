-- Widen application file-size metadata from INTEGER (2 GiB) to BIGINT so
-- administrators can store sizes above 2 GB (up to the 100 GiB metadata limit).
--
-- Additive and data-preserving: PostgreSQL casts every existing value in
-- place. Reverting to INTEGER is only safe while all stored values still fit
-- in a 32-bit integer, so this should not be blindly rolled back.
ALTER TABLE "applications"
  ALTER COLUMN "file_size_bytes" TYPE BIGINT USING "file_size_bytes"::bigint;

ALTER TABLE "application_versions"
  ALTER COLUMN "file_size_bytes" TYPE BIGINT USING "file_size_bytes"::bigint;

ALTER TABLE "application_download_sources"
  ALTER COLUMN "file_size_bytes" TYPE BIGINT USING "file_size_bytes"::bigint;
