import {
  DeclarationType,
  MajorIncidentState,
  MajorPirStatus,
  Prisma,
  Priority,
  RoleName,
  Severity,
} from "../../generated/prisma/client";
import { formatTicketNumber } from "../incidents/domain/incident-rules";

export interface IncidentSnapshot {
  id: string;
  ticketNumber: string;
  shortDescription: string;
  description: string;
  priority: Priority;
  severity: Severity;
  categoryId: string | null;
  subcategoryId: string | null;
  configurationItemId: string | null;
  businessServiceId: string | null;
  affectedLocation: string | null;
  impactedUsers: number;
  assignmentGroupId: string | null;
}

const QUALIFYING = new Set<Priority>([Priority.P1, Priority.P2]);

export function isQualifyingPriority(priority: Priority): boolean {
  return QUALIFYING.has(priority);
}

export async function syncMajorIncident(
  tx: Prisma.TransactionClient,
  incident: IncidentSnapshot,
  actorId: string,
  trigger: string,
  outboxId?: string,
): Promise<string | null> {
  const existing = await tx.majorIncident.findUnique({ where: { sourceIncidentId: incident.id } });
  if (isQualifyingPriority(incident.priority)) {
    if (existing) {
      if (existing.priority !== incident.priority) {
        const declarationType = declarationFor(incident.priority);
        await tx.majorIncident.update({
          where: { id: existing.id },
          data: {
            priority: incident.priority,
            declarationType,
            reviewRequired: false,
            reviewReason: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        await writeHistory(tx, existing.id, actorId, "priority", existing.priority, incident.priority, `Priority changed by ${trigger}`);
        await notifyManagers(tx, existing.id, `${existing.majorIncidentNumber} priority is now ${incident.priority}`, incident.shortDescription);
      }
      await settleOutbox(tx, incident.id, trigger, outboxId);
      return existing.id;
    }
    const createdId = await createMajorIncident(tx, incident, actorId, trigger);
    await settleOutbox(tx, incident.id, trigger, outboxId);
    return createdId;
  }
  if (existing && (trigger === "DOWNGRADED" || isQualifyingPriority(existing.priority))) {
    if (!existing.reviewRequired) {
      const reason = `${incident.ticketNumber} is now ${incident.priority}. The major incident stays open for Incident Manager review.`;
      await tx.majorIncident.update({
        where: { id: existing.id },
        data: { reviewRequired: true, reviewReason: reason, updatedById: actorId, version: { increment: 1 } },
      });
      await writeHistory(tx, existing.id, actorId, "reviewRequired", "false", "true", reason);
      await notifyManagers(tx, existing.id, `${existing.majorIncidentNumber} needs review after a priority downgrade`, reason);
    }
  }
  await settleOutbox(tx, incident.id, trigger, outboxId);
  return existing?.id ?? null;
}

async function createMajorIncident(tx: Prisma.TransactionClient, incident: IncidentSnapshot, actorId: string, trigger: string): Promise<string> {
  const number = await nextSequence(tx, "major.prefix", "MI");
  const service = incident.businessServiceId
    ? await tx.businessService.findUnique({ where: { id: incident.businessServiceId }, select: { name: true } })
    : null;
  const declarationType = declarationFor(incident.priority);
  const reason = trigger === "UPGRADED"
    ? `Automatically declared because ${incident.ticketNumber} was upgraded to ${incident.priority}.`
    : `Automatically declared from ${incident.ticketNumber} because the incident priority is ${incident.priority}.`;
  try {
    const created = await tx.majorIncident.create({
      data: {
        majorIncidentNumber: number,
        shortDescription: incident.shortDescription,
        description: incident.description,
        sourceIncidentId: incident.id,
        priority: incident.priority,
        severity: incident.severity,
        categoryId: incident.categoryId,
        subcategoryId: incident.subcategoryId,
        businessServiceId: incident.businessServiceId,
        primaryConfigurationItemId: incident.configurationItemId,
        assignmentGroupId: incident.assignmentGroupId,
        declarationType,
        declarationReason: reason,
        triggerEvent: trigger,
        declaredById: actorId,
        incidentCommanderId: null,
        businessImpact: `Source incident ${incident.ticketNumber} affects ${incident.impactedUsers} users.`,
        technicalImpact: incident.description,
        customerImpact: incident.affectedLocation ? `Location: ${incident.affectedLocation}` : null,
        impactedUsers: incident.impactedUsers,
        affectedLocations: incident.affectedLocation,
        affectedServices: service?.name ?? null,
        state: MajorIncidentState.DECLARED,
        pirRequired: true,
        pirStatus: MajorPirStatus.NOT_STARTED,
        symptoms: incident.shortDescription,
        createdById: actorId,
        updatedById: actorId,
        history: {
          create: {
            fieldName: "state",
            oldValue: null,
            newValue: MajorIncidentState.DECLARED,
            comment: reason,
            changedById: actorId,
          },
        },
      },
    });
    await notifyManagers(tx, created.id, `Major incident ${number} declared for ${incident.ticketNumber}`, incident.shortDescription, incident.assignmentGroupId);
    return created.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const winner = await tx.majorIncident.findUnique({ where: { sourceIncidentId: incident.id } });
      if (winner) return winner.id;
    }
    throw error;
  }
}

export async function nextSequence(tx: Prisma.TransactionClient, settingKey: string, fallbackPrefix: string): Promise<string> {
  const settings = await tx.appSetting.findMany({
    where: { key: { in: [settingKey, "major.padLength", "ticket.padLength"] } },
  });
  const prefix = settings.find((row) => row.key === settingKey)?.value ?? fallbackPrefix;
  const pad = Number(settings.find((row) => row.key === "major.padLength")?.value ?? settings.find((row) => row.key === "ticket.padLength")?.value ?? 7);
  const rows = await tx.$queryRaw<Array<{ next_number: number }>>`
    UPDATE ticket_sequences
    SET next_number = next_number + 1
    WHERE prefix = ${prefix}
    RETURNING next_number
  `;
  const sequence = Number(rows[0]?.next_number);
  if (!Number.isInteger(sequence)) {
    throw new Error(`Ticket sequence ${prefix} is not configured.`);
  }
  return formatTicketNumber(prefix, sequence, pad);
}

function declarationFor(priority: Priority): DeclarationType {
  return priority === Priority.P1 ? DeclarationType.AUTOMATIC_P1 : DeclarationType.AUTOMATIC_P2;
}

async function writeHistory(
  tx: Prisma.TransactionClient,
  majorIncidentId: string,
  actorId: string,
  fieldName: string,
  oldValue: string | null,
  newValue: string | null,
  comment: string,
) {
  await tx.majorIncidentHistory.create({
    data: { majorIncidentId, fieldName, oldValue, newValue, comment, changedById: actorId },
  });
}

async function notifyManagers(
  tx: Prisma.TransactionClient,
  majorIncidentId: string,
  title: string,
  body: string,
  assignmentGroupId?: string | null,
) {
  const managers = await tx.user.findMany({
    where: {
      isActive: true,
      roles: { some: { role: { name: { in: [RoleName.INCIDENT_MANAGER, RoleName.MAJOR_INCIDENT_MANAGER] } } } },
    },
    select: { id: true },
  });
  const groupMembers = assignmentGroupId
    ? await tx.groupMember.findMany({ where: { groupId: assignmentGroupId }, select: { userId: true } })
    : [];
  const ids = new Set<string>([...managers.map((user) => user.id), ...groupMembers.map((member) => member.userId)]);
  const link = `/major-incidents/${majorIncidentId}`;
  for (const userId of ids) {
    await tx.notification.create({ data: { userId, title, body, link } });
  }
}

async function settleOutbox(tx: Prisma.TransactionClient, incidentId: string, trigger: string, outboxId?: string) {
  if (outboxId) {
    await tx.majorIncidentOutbox.update({
      where: { id: outboxId },
      data: { status: "PROCESSED", processedAt: new Date(), attempts: { increment: 1 }, lastError: null },
    });
    return;
  }
  await tx.majorIncidentOutbox.create({
    data: { incidentId, trigger, status: "PROCESSED", processedAt: new Date(), attempts: 1 },
  });
}

export const COMMUNICATION_TEMPLATES = [
  { key: "INITIAL", label: "Initial major incident notification" },
  { key: "DISRUPTION", label: "Service disruption update" },
  { key: "INVESTIGATION", label: "Investigation update" },
  { key: "WORKAROUND", label: "Workaround announcement" },
  { key: "RESTORATION", label: "Service restoration announcement" },
  { key: "RESOLUTION", label: "Incident resolution notification" },
] as const;
