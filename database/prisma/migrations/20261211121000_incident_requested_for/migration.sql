ALTER TABLE "incidents" ADD COLUMN "requested_for_id" UUID;

UPDATE "incidents" SET "requested_for_id" = "caller_id" WHERE "requested_for_id" IS NULL;

CREATE INDEX "incidents_requested_for_id_idx" ON "incidents"("requested_for_id");

ALTER TABLE "incidents" ADD CONSTRAINT "incidents_requested_for_id_fkey" FOREIGN KEY ("requested_for_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
