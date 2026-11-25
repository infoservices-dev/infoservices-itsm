-- CreateEnum
CREATE TYPE "MajorIncidentState" AS ENUM ('NEW', 'DECLARED', 'ACKNOWLEDGED', 'INVESTIGATING', 'MITIGATING', 'MONITORING', 'RESOLVED', 'PENDING_PIR', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DeclarationType" AS ENUM ('AUTOMATIC_P1', 'AUTOMATIC_P2', 'MANUAL', 'CORRELATED');

-- CreateEnum
CREATE TYPE "MajorTeamRole" AS ENUM ('INCIDENT_COMMANDER', 'TECHNICAL_LEAD', 'APPLICATION_SUPPORT_LEAD', 'INFRASTRUCTURE_LEAD', 'NETWORK_SUPPORT_LEAD', 'DATABASE_SUPPORT_LEAD', 'SECURITY_REPRESENTATIVE', 'BUSINESS_REPRESENTATIVE', 'COMMUNICATIONS_COORDINATOR', 'SUPPORT_ENGINEER');

-- CreateEnum
CREATE TYPE "ParticipationStatus" AS ENUM ('ASSIGNED', 'ACKNOWLEDGED', 'ACTIVE', 'RELEASED');

-- CreateEnum
CREATE TYPE "MajorNoteVisibility" AS ENUM ('INTERNAL', 'TEAM', 'STAKEHOLDER', 'RESOLUTION', 'DECISION');

-- CreateEnum
CREATE TYPE "CommunicationStatus" AS ENUM ('DRAFT', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "MajorPirStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED');

-- CreateEnum
CREATE TYPE "MajorActionType" AS ENUM ('CORRECTIVE', 'PREVENTIVE');

-- CreateEnum
CREATE TYPE "MajorActionStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MajorOutboxStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "SlaMetric" AS ENUM ('ACKNOWLEDGE', 'ASSIGN_COMMANDER', 'START_INVESTIGATION', 'START_MITIGATION', 'RESTORE_SERVICE', 'COMPLETE_PIR');

-- CreateEnum
CREATE TYPE "SlaNoticeKind" AS ENUM ('WARNING', 'BREACH');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "RoleName" ADD VALUE 'MAJOR_INCIDENT_MANAGER';
ALTER TYPE "RoleName" ADD VALUE 'INCIDENT_COMMANDER';
ALTER TYPE "RoleName" ADD VALUE 'TECHNICAL_LEAD';
ALTER TYPE "RoleName" ADD VALUE 'SUPPORT_ENGINEER';
ALTER TYPE "RoleName" ADD VALUE 'COMMUNICATIONS_COORDINATOR';
ALTER TYPE "RoleName" ADD VALUE 'BUSINESS_STAKEHOLDER';
ALTER TYPE "RoleName" ADD VALUE 'PIR_REVIEWER';

-- CreateTable
CREATE TABLE "major_incidents" (
    "id" UUID NOT NULL,
    "major_incident_number" TEXT NOT NULL,
    "short_description" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "source_incident_id" UUID,
    "parent_major_incident_id" UUID,
    "priority" "Priority" NOT NULL,
    "severity" "Severity" NOT NULL,
    "category_id" UUID,
    "subcategory_id" UUID,
    "business_service_id" UUID,
    "primary_configuration_item_id" UUID,
    "assignment_group_id" UUID,
    "declaration_type" "DeclarationType" NOT NULL,
    "declaration_reason" TEXT NOT NULL,
    "trigger_event" TEXT NOT NULL,
    "declared_by_id" UUID NOT NULL,
    "declared_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "incident_commander_id" UUID,
    "commander_assigned_at" TIMESTAMP(3),
    "technical_lead_id" UUID,
    "business_impact" TEXT,
    "technical_impact" TEXT,
    "customer_impact" TEXT,
    "impacted_users" INTEGER NOT NULL DEFAULT 0,
    "affected_locations" TEXT,
    "affected_services" TEXT,
    "affected_applications" TEXT,
    "service_availability" TEXT,
    "estimated_business_impact" TEXT,
    "impact_description" TEXT,
    "state" "MajorIncidentState" NOT NULL DEFAULT 'DECLARED',
    "review_required" BOOLEAN NOT NULL DEFAULT false,
    "review_reason" TEXT,
    "acknowledged_at" TIMESTAMP(3),
    "investigation_started_at" TIMESTAMP(3),
    "mitigation_started_at" TIMESTAMP(3),
    "service_restored_at" TIMESTAMP(3),
    "restoration_summary" TEXT,
    "resolution_code" TEXT,
    "resolution_notes" TEXT,
    "service_validation_status" TEXT,
    "customer_confirmation" TEXT,
    "resolved_by_id" UUID,
    "resolved_at" TIMESTAMP(3),
    "pir_required" BOOLEAN NOT NULL DEFAULT true,
    "pir_status" "MajorPirStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "symptoms" TEXT,
    "workaround" TEXT,
    "communication_plan" TEXT,
    "communication_frequency" TEXT,
    "customer_communication_required" BOOLEAN NOT NULL DEFAULT false,
    "escalation_level" INTEGER NOT NULL DEFAULT 0,
    "escalation_reason" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by_id" UUID NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "major_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_related_incidents" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "linked_by_id" UUID NOT NULL,
    "linked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_related_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_team_members" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "MajorTeamRole" NOT NULL,
    "assignment_group_id" UUID,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_at" TIMESTAMP(3),
    "availability" TEXT,
    "responsibilities" TEXT,
    "participation_status" "ParticipationStatus" NOT NULL DEFAULT 'ASSIGNED',

    CONSTRAINT "major_incident_team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_tasks" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assignee_id" UUID,
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "due_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_notes" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "visibility" "MajorNoteVisibility" NOT NULL,
    "content" TEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_communications" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "template_key" TEXT NOT NULL,
    "recipient_group" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "CommunicationStatus" NOT NULL DEFAULT 'SENT',
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_communications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_history" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "field_name" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "comment" TEXT,
    "changed_by_id" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_investigations" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "related_change_id" UUID,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_investigations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_decisions" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "decided_by_id" UUID NOT NULL,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_bridges" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "bridge_number" TEXT NOT NULL,
    "details" TEXT,
    "opened_by_id" UUID NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "major_incident_bridges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_pirs" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "owner_id" UUID,
    "pir_date" TIMESTAMP(3),
    "summary" TEXT,
    "root_cause" TEXT,
    "contributing_factors" TEXT,
    "detection_gaps" TEXT,
    "response_effectiveness" TEXT,
    "business_impact" TEXT,
    "customer_impact" TEXT,
    "recovery_details" TEXT,
    "what_happened" TEXT,
    "why_it_happened" TEXT,
    "what_went_well" TEXT,
    "what_went_wrong" TEXT,
    "lessons_learned" TEXT,
    "status" "MajorPirStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "related_problem_id" UUID,
    "approved_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "major_incident_pirs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_actions" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "pir_id" UUID,
    "number" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "action_type" "MajorActionType" NOT NULL,
    "owner_id" UUID,
    "assignment_group_id" UUID,
    "priority" "Priority" NOT NULL DEFAULT 'P3',
    "due_date" TIMESTAMP(3),
    "status" "MajorActionStatus" NOT NULL DEFAULT 'OPEN',
    "completed_at" TIMESTAMP(3),
    "verification" TEXT,
    "related_problem_id" UUID,
    "related_change_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_sla_targets" (
    "id" UUID NOT NULL,
    "priority" "Priority" NOT NULL,
    "metric" "SlaMetric" NOT NULL,
    "target_minutes" INTEGER NOT NULL,

    CONSTRAINT "major_incident_sla_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_sla_notices" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "metric" "SlaMetric" NOT NULL,
    "kind" "SlaNoticeKind" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_sla_notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_attachments" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_correlations" (
    "id" UUID NOT NULL,
    "major_incident_id" UUID NOT NULL,
    "related_major_incident_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "major_incident_correlations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "major_incident_outbox" (
    "id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "trigger" TEXT NOT NULL,
    "status" "MajorOutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "major_incident_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "major_incidents_major_incident_number_key" ON "major_incidents"("major_incident_number");

-- CreateIndex
CREATE UNIQUE INDEX "major_incidents_source_incident_id_key" ON "major_incidents"("source_incident_id");

-- CreateIndex
CREATE INDEX "major_incidents_state_idx" ON "major_incidents"("state");

-- CreateIndex
CREATE INDEX "major_incidents_priority_idx" ON "major_incidents"("priority");

-- CreateIndex
CREATE INDEX "major_incidents_incident_commander_id_idx" ON "major_incidents"("incident_commander_id");

-- CreateIndex
CREATE INDEX "major_incidents_assignment_group_id_idx" ON "major_incidents"("assignment_group_id");

-- CreateIndex
CREATE INDEX "major_incidents_business_service_id_idx" ON "major_incidents"("business_service_id");

-- CreateIndex
CREATE INDEX "major_incidents_created_at_idx" ON "major_incidents"("created_at");

-- CreateIndex
CREATE INDEX "major_incidents_declared_at_idx" ON "major_incidents"("declared_at");

-- CreateIndex
CREATE INDEX "major_incidents_review_required_idx" ON "major_incidents"("review_required");

-- CreateIndex
CREATE INDEX "major_incident_related_incidents_incident_id_idx" ON "major_incident_related_incidents"("incident_id");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_related_incidents_major_incident_id_incident_key" ON "major_incident_related_incidents"("major_incident_id", "incident_id");

-- CreateIndex
CREATE INDEX "major_incident_team_members_major_incident_id_idx" ON "major_incident_team_members"("major_incident_id");

-- CreateIndex
CREATE INDEX "major_incident_team_members_user_id_idx" ON "major_incident_team_members"("user_id");

-- CreateIndex
CREATE INDEX "major_incident_tasks_major_incident_id_idx" ON "major_incident_tasks"("major_incident_id");

-- CreateIndex
CREATE INDEX "major_incident_notes_major_incident_id_created_at_idx" ON "major_incident_notes"("major_incident_id", "created_at");

-- CreateIndex
CREATE INDEX "major_incident_communications_major_incident_id_created_at_idx" ON "major_incident_communications"("major_incident_id", "created_at");

-- CreateIndex
CREATE INDEX "major_incident_history_major_incident_id_changed_at_idx" ON "major_incident_history"("major_incident_id", "changed_at");

-- CreateIndex
CREATE INDEX "major_incident_investigations_major_incident_id_created_at_idx" ON "major_incident_investigations"("major_incident_id", "created_at");

-- CreateIndex
CREATE INDEX "major_incident_decisions_major_incident_id_decided_at_idx" ON "major_incident_decisions"("major_incident_id", "decided_at");

-- CreateIndex
CREATE INDEX "major_incident_bridges_major_incident_id_idx" ON "major_incident_bridges"("major_incident_id");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_pirs_major_incident_id_key" ON "major_incident_pirs"("major_incident_id");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_actions_number_key" ON "major_incident_actions"("number");

-- CreateIndex
CREATE INDEX "major_incident_actions_major_incident_id_idx" ON "major_incident_actions"("major_incident_id");

-- CreateIndex
CREATE INDEX "major_incident_actions_status_idx" ON "major_incident_actions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_sla_targets_priority_metric_key" ON "major_incident_sla_targets"("priority", "metric");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_sla_notices_major_incident_id_metric_kind_key" ON "major_incident_sla_notices"("major_incident_id", "metric", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_attachments_storage_key_key" ON "major_incident_attachments"("storage_key");

-- CreateIndex
CREATE INDEX "major_incident_attachments_major_incident_id_idx" ON "major_incident_attachments"("major_incident_id");

-- CreateIndex
CREATE UNIQUE INDEX "major_incident_correlations_major_incident_id_related_major_key" ON "major_incident_correlations"("major_incident_id", "related_major_incident_id");

-- CreateIndex
CREATE INDEX "major_incident_outbox_status_created_at_idx" ON "major_incident_outbox"("status", "created_at");

-- CreateIndex
CREATE INDEX "major_incident_outbox_incident_id_idx" ON "major_incident_outbox"("incident_id");

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_source_incident_id_fkey" FOREIGN KEY ("source_incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_parent_major_incident_id_fkey" FOREIGN KEY ("parent_major_incident_id") REFERENCES "major_incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "incident_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_subcategory_id_fkey" FOREIGN KEY ("subcategory_id") REFERENCES "incident_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_business_service_id_fkey" FOREIGN KEY ("business_service_id") REFERENCES "business_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_primary_configuration_item_id_fkey" FOREIGN KEY ("primary_configuration_item_id") REFERENCES "configuration_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_assignment_group_id_fkey" FOREIGN KEY ("assignment_group_id") REFERENCES "assignment_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_declared_by_id_fkey" FOREIGN KEY ("declared_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_incident_commander_id_fkey" FOREIGN KEY ("incident_commander_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_technical_lead_id_fkey" FOREIGN KEY ("technical_lead_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incidents" ADD CONSTRAINT "major_incidents_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_related_incidents" ADD CONSTRAINT "major_incident_related_incidents_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_related_incidents" ADD CONSTRAINT "major_incident_related_incidents_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_related_incidents" ADD CONSTRAINT "major_incident_related_incidents_linked_by_id_fkey" FOREIGN KEY ("linked_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_team_members" ADD CONSTRAINT "major_incident_team_members_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_team_members" ADD CONSTRAINT "major_incident_team_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_team_members" ADD CONSTRAINT "major_incident_team_members_assignment_group_id_fkey" FOREIGN KEY ("assignment_group_id") REFERENCES "assignment_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_tasks" ADD CONSTRAINT "major_incident_tasks_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_tasks" ADD CONSTRAINT "major_incident_tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_notes" ADD CONSTRAINT "major_incident_notes_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_notes" ADD CONSTRAINT "major_incident_notes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_communications" ADD CONSTRAINT "major_incident_communications_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_communications" ADD CONSTRAINT "major_incident_communications_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_history" ADD CONSTRAINT "major_incident_history_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_history" ADD CONSTRAINT "major_incident_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_investigations" ADD CONSTRAINT "major_incident_investigations_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_investigations" ADD CONSTRAINT "major_incident_investigations_related_change_id_fkey" FOREIGN KEY ("related_change_id") REFERENCES "change_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_investigations" ADD CONSTRAINT "major_incident_investigations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_decisions" ADD CONSTRAINT "major_incident_decisions_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_decisions" ADD CONSTRAINT "major_incident_decisions_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_bridges" ADD CONSTRAINT "major_incident_bridges_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_bridges" ADD CONSTRAINT "major_incident_bridges_opened_by_id_fkey" FOREIGN KEY ("opened_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_pirs" ADD CONSTRAINT "major_incident_pirs_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_pirs" ADD CONSTRAINT "major_incident_pirs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_pirs" ADD CONSTRAINT "major_incident_pirs_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_pirs" ADD CONSTRAINT "major_incident_pirs_related_problem_id_fkey" FOREIGN KEY ("related_problem_id") REFERENCES "problems"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_pir_id_fkey" FOREIGN KEY ("pir_id") REFERENCES "major_incident_pirs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_assignment_group_id_fkey" FOREIGN KEY ("assignment_group_id") REFERENCES "assignment_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_related_problem_id_fkey" FOREIGN KEY ("related_problem_id") REFERENCES "problems"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_actions" ADD CONSTRAINT "major_incident_actions_related_change_id_fkey" FOREIGN KEY ("related_change_id") REFERENCES "change_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_sla_notices" ADD CONSTRAINT "major_incident_sla_notices_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_attachments" ADD CONSTRAINT "major_incident_attachments_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_attachments" ADD CONSTRAINT "major_incident_attachments_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_correlations" ADD CONSTRAINT "major_incident_correlations_major_incident_id_fkey" FOREIGN KEY ("major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "major_incident_correlations" ADD CONSTRAINT "major_incident_correlations_related_major_incident_id_fkey" FOREIGN KEY ("related_major_incident_id") REFERENCES "major_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "ticket_sequences" ("prefix", "next_number")
VALUES ('MI', 1000), ('MIACT', 1000), ('MITASK', 1000)
ON CONFLICT ("prefix") DO NOTHING;

INSERT INTO "major_incident_sla_targets" ("id", "priority", "metric", "target_minutes")
SELECT gen_random_uuid(), seed.priority::"Priority", seed.metric::"SlaMetric", seed.minutes
FROM (VALUES
  ('P1', 'ACKNOWLEDGE', 15),
  ('P1', 'ASSIGN_COMMANDER', 15),
  ('P1', 'START_INVESTIGATION', 30),
  ('P1', 'START_MITIGATION', 60),
  ('P1', 'RESTORE_SERVICE', 240),
  ('P1', 'COMPLETE_PIR', 2880),
  ('P2', 'ACKNOWLEDGE', 30),
  ('P2', 'ASSIGN_COMMANDER', 60),
  ('P2', 'START_INVESTIGATION', 120),
  ('P2', 'START_MITIGATION', 240),
  ('P2', 'RESTORE_SERVICE', 480),
  ('P2', 'COMPLETE_PIR', 7200)
) AS seed(priority, metric, minutes)
ON CONFLICT ("priority", "metric") DO NOTHING;
