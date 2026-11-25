ALTER TABLE "change_requests" DROP CONSTRAINT IF EXISTS "change_requests_related_problem_id_fkey";
DROP INDEX IF EXISTS "change_requests_related_problem_id_idx";
ALTER TABLE "change_requests" DROP COLUMN IF EXISTS "related_problem_id";

ALTER TABLE "major_incident_pirs" DROP CONSTRAINT IF EXISTS "major_incident_pirs_related_problem_id_fkey";
ALTER TABLE "major_incident_pirs" DROP COLUMN IF EXISTS "related_problem_id";

ALTER TABLE "major_incident_actions" DROP CONSTRAINT IF EXISTS "major_incident_actions_related_problem_id_fkey";
ALTER TABLE "major_incident_actions" DROP COLUMN IF EXISTS "related_problem_id";

DROP TABLE IF EXISTS "problems";
DROP TYPE IF EXISTS "ProblemState";

DELETE FROM "ticket_sequences" WHERE "prefix" = 'PRB';
