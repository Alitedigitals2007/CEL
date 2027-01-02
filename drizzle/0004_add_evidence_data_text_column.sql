ALTER TABLE "file_upload_records" DROP COLUMN IF EXISTS "data";
ALTER TABLE "file_upload_records" ADD COLUMN "data" text;
