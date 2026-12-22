-- Additive migration: Command Library (categories + commands).
-- Creates new tables only; no existing table, column or row is modified.

CREATE TABLE "command_categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_en" TEXT,
    "name_ru" TEXT,
    "description" TEXT,
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "command_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "commands" (
    "id" UUID NOT NULL,
    "category_id" UUID,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "title_en" TEXT,
    "title_ru" TEXT,
    "description" TEXT NOT NULL,
    "description_en" TEXT,
    "description_ru" TEXT,
    "command" TEXT NOT NULL,
    "instructions" TEXT,
    "instructions_en" TEXT,
    "instructions_ru" TEXT,
    "prerequisites" TEXT,
    "prerequisites_en" TEXT,
    "prerequisites_ru" TEXT,
    "warning" TEXT,
    "warning_en" TEXT,
    "warning_ru" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "seo_title" TEXT,
    "seo_description" TEXT,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "commands_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "command_categories_slug_key" ON "command_categories"("slug");
CREATE INDEX "command_categories_is_active_sort_order_idx" ON "command_categories"("is_active", "sort_order");

CREATE UNIQUE INDEX "commands_slug_key" ON "commands"("slug");
CREATE INDEX "commands_published_sort_order_idx" ON "commands"("published", "sort_order");
CREATE INDEX "commands_category_id_idx" ON "commands"("category_id");
CREATE INDEX "commands_featured_idx" ON "commands"("featured");

ALTER TABLE "commands" ADD CONSTRAINT "commands_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "command_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
