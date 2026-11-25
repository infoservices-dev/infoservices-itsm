import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  DeclarationType,
  MajorIncident,
  MajorIncidentState,
  MajorNoteVisibility,
  MajorOutboxStatus,
  MajorPirStatus,
  NoteType,
  ParticipationStatus,
  Prisma,
  Priority,
  SlaNoticeKind,
  TaskStatus,
} from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { paginationMeta } from "../../common/pagination";
import { AuthenticatedUser } from "../../common/auth/authenticated-user";
import { userSelect } from "../users/user.presenter";
import { StorageService } from "../attachments/storage.service";
import { assertSafeUpload } from "../attachments/file-validation";
import {
  canAddNote,
  canCancel,
  canCommand,
  canCommunicate,
  canDeclare,
  canEditTechnical,
  canReviewPir,
  isMajorManager,
} from "./major-incident.access";
import {
  BridgeDto,
  CommanderDto,
  CommunicationDto,
  CreateMajorIncidentDto,
  DecisionDto,
  InvestigationDto,
  MajorIncidentQueryDto,
  NoteDto,
  PirDto,
  RelatedIncidentDto,
  ReopenDto,
  ResolveDto,
  StateDto,
  TaskDto,
  TeamMemberDto,
  UpdateMajorIncidentDto,
  UpdateTaskDto,
} from "./major-incident.dto";
import { COMMUNICATION_TEMPLATES, nextSequence, syncMajorIncident } from "./major-incident.engine";
import { ACTIVE_STATES, BusinessCalendar, clocksFor, elapsedMinutes, readSla, transitionAllowed } from "./major-incident.workflow";

const personSelect = { select: userSelect };

const listInclude = {
  sourceIncident: { select: { id: true, ticketNumber: true, status: true } },
  businessService: { select: { id: true, name: true } },
  configurationItem: { select: { id: true, name: true } },
  incidentCommander: personSelect,
  assignmentGroup: { select: { id: true, name: true } },
  createdBy: personSelect,
  updatedBy: personSelect,
} satisfies Prisma.MajorIncidentInclude;

@Injectable()
export class MajorIncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async syncFromIncident(tx: Prisma.TransactionClient, incident: Parameters<typeof syncMajorIncident>[1], actorId: string, trigger: string) {
    return syncMajorIncident(tx, incident, actorId, trigger);
  }

  async list(query: MajorIncidentQueryDto, user: AuthenticatedUser) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const where = this.where(query, user);
    const [totalRecords, rows] = await this.prisma.$transaction([
      this.prisma.majorIncident.count({ where }),
      this.prisma.majorIncident.findMany({
        where,
        include: listInclude,
        orderBy: { [query.sortBy ?? "declaredAt"]: query.sortOrder ?? "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { data: rows.map(presentList), pagination: paginationMeta(page, pageSize, totalRecords) };
  }

  async export(query: MajorIncidentQueryDto, user: AuthenticatedUser) {
    const rows = await this.prisma.majorIncident.findMany({
      where: this.where(query, user),
      include: listInclude,
      orderBy: { declaredAt: "desc" },
      take: 5000,
    });
    const header = ["Number", "Short description", "Source", "Priority", "Severity", "Service", "CI", "Impacted users", "Commander", "Group", "State", "Declared", "Acknowledged", "Resolved", "Created by", "Created", "Updated by", "Updated"];
    const lines = rows.map((row) => {
      const item = presentList(row);
      return [item.majorIncidentNumber, item.shortDescription, item.sourceIncidentNumber, item.priority, item.severity, item.businessService?.name, item.configurationItem?.name, item.impactedUsers, item.incidentCommander?.name, item.assignmentGroup?.name, item.state, item.declaredAt, item.acknowledgedAt, item.resolvedAt, item.createdBy?.name, item.createdAt, item.updatedBy?.name, item.updatedAt]
        .map((value) => `"${String(value ?? "").replaceAll("\"", "\"\"")}"`)
        .join(",");
    });
    return [header.join(","), ...lines].join("\n");
  }

  async summary() {
    const [total, active, p1, p2, pendingCommander, pendingAck, inProgress, resolved, pendingPir, closed, byPriority, byState, byService, byGroup, byCategory, byMonth, mtta, mttr, recent, pendingReviews, recentlyResolved] = await Promise.all([
      this.prisma.majorIncident.count(),
      this.prisma.majorIncident.count({ where: { state: { in: ACTIVE_STATES } } }),
      this.prisma.majorIncident.count({ where: { priority: Priority.P1, state: { notIn: [MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED] } } }),
      this.prisma.majorIncident.count({ where: { priority: Priority.P2, state: { notIn: [MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED] } } }),
      this.prisma.majorIncident.count({ where: { incidentCommanderId: null, state: { notIn: [MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED] } } }),
      this.prisma.majorIncident.count({ where: { acknowledgedAt: null, state: { in: [MajorIncidentState.NEW, MajorIncidentState.DECLARED] } } }),
      this.prisma.majorIncident.count({ where: { state: { in: [MajorIncidentState.INVESTIGATING, MajorIncidentState.MITIGATING, MajorIncidentState.MONITORING] } } }),
      this.prisma.majorIncident.count({ where: { state: MajorIncidentState.RESOLVED } }),
      this.prisma.majorIncident.count({ where: { state: MajorIncidentState.PENDING_PIR } }),
      this.prisma.majorIncident.count({ where: { state: MajorIncidentState.CLOSED } }),
      this.prisma.majorIncident.groupBy({ by: ["priority"], _count: { _all: true } }),
      this.prisma.majorIncident.groupBy({ by: ["state"], _count: { _all: true } }),
      this.prisma.majorIncident.groupBy({ by: ["businessServiceId"], _count: { _all: true } }),
      this.prisma.majorIncident.groupBy({ by: ["assignmentGroupId"], _count: { _all: true } }),
      this.prisma.majorIncident.groupBy({ by: ["categoryId"], _count: { _all: true } }),
      this.prisma.$queryRaw<Array<{ month: string; count: number }>>`
        SELECT to_char(date_trunc('month', declared_at), 'YYYY-MM') AS month, COUNT(*)::int AS count
        FROM major_incidents GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<Array<{ minutes: number | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (acknowledged_at - declared_at)) / 60) AS minutes
        FROM major_incidents WHERE acknowledged_at IS NOT NULL`,
      this.prisma.$queryRaw<Array<{ minutes: number | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (service_restored_at - declared_at)) / 60) AS minutes
        FROM major_incidents WHERE service_restored_at IS NOT NULL`,
      this.prisma.majorIncident.findMany({ where: { state: { in: ACTIVE_STATES } }, include: listInclude, orderBy: [{ priority: "asc" }, { declaredAt: "desc" }], take: 8 }),
      this.prisma.majorIncident.findMany({ where: { reviewRequired: true }, include: listInclude, orderBy: { updatedAt: "desc" }, take: 8 }),
      this.prisma.majorIncident.findMany({ where: { state: { in: [MajorIncidentState.RESOLVED, MajorIncidentState.PENDING_PIR, MajorIncidentState.CLOSED] } }, include: listInclude, orderBy: { resolvedAt: "desc" }, take: 8 }),
    ]);
    const services = await this.prisma.businessService.findMany({ select: { id: true, name: true } });
    const groups = await this.prisma.assignmentGroup.findMany({ select: { id: true, name: true } });
    const categories = await this.prisma.incidentCategory.findMany({ select: { id: true, name: true } });
    const nameOf = (rows: Array<{ id: string; name: string }>, id: string | null) => rows.find((row) => row.id === id)?.name ?? "Unassigned";
    return {
      data: {
        cards: { total, active, p1, p2, pendingCommander, pendingAck, inProgress, resolved, pendingPir, closed },
        byPriority: byPriority.map((row) => ({ label: row.priority, count: row._count._all })),
        byState: byState.map((row) => ({ label: row.state, count: row._count._all })),
        byService: byService.map((row) => ({ id: row.businessServiceId, label: nameOf(services, row.businessServiceId), count: row._count._all })),
        byGroup: byGroup.map((row) => ({ id: row.assignmentGroupId, label: nameOf(groups, row.assignmentGroupId), count: row._count._all })),
        byCategory: byCategory.map((row) => ({ id: row.categoryId, label: nameOf(categories, row.categoryId), count: row._count._all })),
        byMonth,
        meanTimeToAcknowledge: Number(mtta[0]?.minutes ?? 0),
        meanTimeToRestore: Number(mttr[0]?.minutes ?? 0),
        activeRecords: recent.map(presentList),
        pendingReviews: pendingReviews.map(presentList),
        recentlyResolved: recentlyResolved.map(presentList),
      },
    };
  }

  async active() {
    const rows = await this.prisma.majorIncident.findMany({
      where: { state: { in: ACTIVE_STATES } },
      include: listInclude,
      orderBy: [{ priority: "asc" }, { declaredAt: "desc" }],
    });
    return { data: rows.map(presentList) };
  }

  async correlations(id?: string) {
    const current = id ? await this.prisma.majorIncident.findUnique({ where: { id } }) : null;
    if (id && !current) throw new NotFoundException("Major incident not found.");
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const matches: Prisma.MajorIncidentWhereInput[] = [];
    if (current?.businessServiceId) matches.push({ businessServiceId: current.businessServiceId });
    if (current?.primaryConfigurationItemId) matches.push({ primaryConfigurationItemId: current.primaryConfigurationItemId });
    if (current?.categoryId) matches.push({ categoryId: current.categoryId });
    if (current?.affectedLocations) matches.push({ affectedLocations: current.affectedLocations });
    if (current && matches.length === 0) return { data: [] };
    const rows = await this.prisma.majorIncident.findMany({
      where: {
        id: current ? { not: current.id } : undefined,
        createdAt: { gte: since },
        OR: current ? matches : undefined,
      },
      include: listInclude,
      take: 20,
      orderBy: { declaredAt: "desc" },
    });
    const data = rows.map((row) => {
      const reasons: string[] = [];
      if (current?.businessServiceId && row.businessServiceId === current.businessServiceId) reasons.push("Business service");
      if (current?.primaryConfigurationItemId && row.primaryConfigurationItemId === current.primaryConfigurationItemId) reasons.push("Configuration item");
      if (current?.categoryId && row.categoryId === current.categoryId) reasons.push("Category");
      if (current?.affectedLocations && row.affectedLocations === current.affectedLocations) reasons.push("Location");
      if (!current && row.shortDescription) reasons.push("Open in the same time window");
      return { ...presentList(row), reasons, score: reasons.length };
    }).filter((row) => !current || row.score > 0);
    return { data };
  }

  templates() {
    return { data: COMMUNICATION_TEMPLATES };
  }

  async get(id: string) {
    const record = await this.load(id);
    const sla = await this.scanSla(record);
    return { data: { ...presentDetail(record), sla } };
  }

  async create(dto: CreateMajorIncidentDto, user: AuthenticatedUser) {
    if (!canDeclare(user)) throw new ForbiddenException("Only an Incident Manager can declare a major incident.");
    const id = await this.prisma.$transaction(async (tx) => {
      if (dto.sourceIncidentId) {
        const source = await tx.incident.findFirst({ where: { id: dto.sourceIncidentId, archivedAt: null } });
        if (!source) throw new NotFoundException("Source incident not found.");
        const existing = await tx.majorIncident.findUnique({ where: { sourceIncidentId: source.id } });
        if (existing) throw new ConflictException(`This incident is already linked to ${existing.majorIncidentNumber}.`);
      }
      const number = await nextSequence(tx, "major.prefix", "MI");
      const created = await tx.majorIncident.create({
        data: {
          majorIncidentNumber: number,
          shortDescription: dto.shortDescription.trim(),
          description: dto.description.trim(),
          sourceIncidentId: dto.sourceIncidentId ?? null,
          priority: dto.priority ?? Priority.P2,
          severity: dto.severity ?? "HIGH",
          categoryId: dto.categoryId ?? null,
          subcategoryId: dto.subcategoryId ?? null,
          businessServiceId: dto.businessServiceId ?? null,
          primaryConfigurationItemId: dto.configurationItemId ?? null,
          assignmentGroupId: dto.assignmentGroupId ?? null,
          declarationType: dto.declarationType ?? DeclarationType.MANUAL,
          declarationReason: dto.declarationReason.trim(),
          triggerEvent: "MANUAL",
          declaredById: user.id,
          impactedUsers: dto.impactedUsers ?? 0,
          affectedLocations: dto.affectedLocations ?? null,
          businessImpact: dto.businessImpact ?? null,
          state: MajorIncidentState.DECLARED,
          createdById: user.id,
          updatedById: user.id,
          history: { create: { fieldName: "state", oldValue: null, newValue: MajorIncidentState.DECLARED, comment: dto.declarationReason, changedById: user.id } },
        },
      });
      return created.id;
    });
    return this.get(id);
  }

  async update(id: string, dto: UpdateMajorIncidentDto, user: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.mutable(tx, id, dto.version);
      if (!canCommand(user, current.incidentCommanderId) && !canEditTechnical(user, current.incidentCommanderId, current.technicalLeadId)) {
        throw new ForbiddenException("You cannot edit this major incident.");
      }
      if (dto.parentMajorIncidentId) {
        if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("Only the Incident Commander can correlate a parent major incident.");
        if (dto.parentMajorIncidentId === id) throw new BadRequestException("A major incident cannot be its own parent.");
      }
      if (dto.priority && dto.priority !== current.priority && !isMajorManager(user)) {
        throw new ForbiddenException("Only an Incident Manager can reclassify priority.");
      }
      if ((dto.priority && !["P1", "P2"].includes(dto.priority)) && !dto.reviewJustification) {
        throw new BadRequestException("Reclassification below P2 requires a justification.");
      }
      await tx.majorIncident.update({
        where: { id },
        data: {
          shortDescription: dto.shortDescription?.trim(),
          description: dto.description?.trim(),
          parentMajorIncidentId: dto.parentMajorIncidentId,
          priority: dto.priority,
          severity: dto.severity,
          categoryId: dto.categoryId,
          subcategoryId: dto.subcategoryId,
          businessServiceId: dto.businessServiceId,
          primaryConfigurationItemId: dto.configurationItemId,
          assignmentGroupId: dto.assignmentGroupId,
          technicalLeadId: dto.technicalLeadId,
          businessImpact: dto.businessImpact,
          technicalImpact: dto.technicalImpact,
          customerImpact: dto.customerImpact,
          impactedUsers: dto.impactedUsers,
          affectedLocations: dto.affectedLocations,
          affectedServices: dto.affectedServices,
          affectedApplications: dto.affectedApplications,
          serviceAvailability: dto.serviceAvailability,
          estimatedBusinessImpact: dto.estimatedBusinessImpact,
          impactDescription: dto.impactDescription,
          symptoms: dto.symptoms,
          workaround: dto.workaround,
          communicationPlan: dto.communicationPlan,
          communicationFrequency: dto.communicationFrequency,
          customerCommunicationRequired: dto.customerCommunicationRequired,
          escalationLevel: dto.escalationLevel,
          escalationReason: dto.escalationReason,
          pirRequired: dto.pirRequired,
          declarationType: dto.parentMajorIncidentId ? DeclarationType.CORRELATED : undefined,
          reviewRequired: dto.reviewJustification ? false : undefined,
          reviewReason: dto.reviewJustification ?? undefined,
          updatedById: user.id,
          version: { increment: 1 },
        },
      });
      await tx.majorIncidentHistory.create({
        data: { majorIncidentId: id, fieldName: "record", oldValue: null, newValue: "updated", comment: dto.reviewJustification ?? "Record updated", changedById: user.id },
      });
    });
    return this.get(id);
  }

  async changeState(id: string, dto: StateDto, user: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.mutable(tx, id, dto.version);
      if (dto.state === MajorIncidentState.CANCELLED) {
        if (!canCancel(user)) throw new ForbiddenException("Only an Incident Manager can cancel a major incident.");
        if (!dto.comment || dto.comment.trim().length < 5) throw new BadRequestException("Cancellation requires a justification.");
      } else if (!canCommand(user, current.incidentCommanderId)) {
        throw new ForbiddenException("You cannot change this major incident state.");
      }
      if (!transitionAllowed(current.state, dto.state, current.pirRequired, current.pirStatus)) {
        throw new BadRequestException(`Cannot change state from ${current.state} to ${dto.state}.`);
      }
      await this.applyState(tx, current, dto.state, user.id, dto.comment ?? null);
    });
    return this.get(id);
  }

  async acknowledge(id: string, version: number, user: AuthenticatedUser) {
    return this.changeState(id, { version, state: MajorIncidentState.ACKNOWLEDGED, comment: "Acknowledged" }, user);
  }

  async assignCommander(id: string, dto: CommanderDto, user: AuthenticatedUser) {
    if (!isMajorManager(user)) throw new ForbiddenException("Only an Incident Manager can assign the Incident Commander.");
    await this.prisma.$transaction(async (tx) => {
      const current = await this.mutable(tx, id, dto.version);
      const commander = await tx.user.findFirst({ where: { id: dto.incidentCommanderId, isActive: true } });
      if (!commander) throw new NotFoundException("Commander not found.");
      await tx.majorIncident.update({
        where: { id },
        data: {
          incidentCommanderId: commander.id,
          commanderAssignedAt: current.commanderAssignedAt ?? new Date(),
          updatedById: user.id,
          version: { increment: 1 },
        },
      });
      await tx.majorIncidentTeamMember.create({
        data: { majorIncidentId: id, userId: commander.id, role: "INCIDENT_COMMANDER", participationStatus: ParticipationStatus.ASSIGNED },
      });
      await tx.majorIncidentHistory.create({
        data: { majorIncidentId: id, fieldName: "incidentCommanderId", oldValue: current.incidentCommanderId, newValue: commander.id, comment: "Incident Commander assigned", changedById: user.id },
      });
      await tx.notification.create({
        data: { userId: commander.id, title: `${current.majorIncidentNumber} assigned to you as Incident Commander`, body: current.shortDescription, link: `/major-incidents/${id}` },
      });
    });
    return this.get(id);
  }

  async addTeamMember(id: string, dto: TeamMemberDto, user: AuthenticatedUser) {
    const current = await this.prisma.majorIncident.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Major incident not found.");
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot manage the response team.");
    const member = await this.prisma.majorIncidentTeamMember.create({
      data: {
        majorIncidentId: id,
        userId: dto.userId,
        role: dto.role,
        assignmentGroupId: dto.assignmentGroupId ?? null,
        availability: dto.availability ?? null,
        responsibilities: dto.responsibilities ?? null,
        participationStatus: dto.participationStatus ?? ParticipationStatus.ASSIGNED,
      },
      include: { user: personSelect, assignmentGroup: true },
    });
    if (dto.role === "TECHNICAL_LEAD") {
      await this.prisma.majorIncident.update({ where: { id }, data: { technicalLeadId: dto.userId, updatedById: user.id, version: { increment: 1 } } });
    }
    await this.prisma.notification.create({
      data: { userId: dto.userId, title: `You were added to ${current.majorIncidentNumber}`, body: dto.role, link: `/major-incidents/${id}` },
    });
    return { data: member };
  }

  async team(id: string) {
    await this.ensure(id);
    const rows = await this.prisma.majorIncidentTeamMember.findMany({
      where: { majorIncidentId: id },
      include: { user: personSelect, assignmentGroup: true },
      orderBy: { assignedAt: "asc" },
    });
    return { data: rows };
  }

  async removeTeamMember(id: string, memberId: string, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot manage the response team.");
    await this.prisma.majorIncidentTeamMember.deleteMany({ where: { id: memberId, majorIncidentId: id } });
    return { data: { removed: true } };
  }

  async addRelated(id: string, dto: RelatedIncidentDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot link incidents.");
    const incident = await this.prisma.incident.findFirst({ where: { id: dto.incidentId, archivedAt: null } });
    if (!incident) throw new NotFoundException("Incident not found.");
    const row = await this.prisma.majorIncidentRelatedIncident.create({
      data: { majorIncidentId: id, incidentId: incident.id, linkedById: user.id },
    });
    return { data: row };
  }

  async removeRelated(id: string, incidentId: string, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot unlink incidents.");
    await this.prisma.majorIncidentRelatedIncident.deleteMany({ where: { majorIncidentId: id, incidentId } });
    return { data: { removed: true } };
  }

  async addTask(id: string, dto: TaskDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canEditTechnical(user, current.incidentCommanderId, current.technicalLeadId)) throw new ForbiddenException("You cannot add tasks.");
    const number = await this.prisma.$transaction((tx) => nextSequence(tx, "major.taskPrefix", "MITASK"));
    const task = await this.prisma.majorIncidentTask.create({
      data: { majorIncidentId: id, number, title: dto.title.trim(), description: dto.description ?? null, assigneeId: dto.assigneeId ?? null, dueAt: dto.dueAt ? new Date(dto.dueAt) : null },
    });
    return { data: task };
  }

  async tasks(id: string) {
    await this.ensure(id);
    return { data: await this.prisma.majorIncidentTask.findMany({ where: { majorIncidentId: id }, include: { assignee: personSelect }, orderBy: { createdAt: "asc" } }) };
  }

  async updateTask(id: string, taskId: string, dto: UpdateTaskDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    const task = await this.prisma.majorIncidentTask.findFirst({ where: { id: taskId, majorIncidentId: id } });
    if (!task) throw new NotFoundException("Task not found.");
    const ownsTask = task.assigneeId === user.id;
    if (!ownsTask && !canEditTechnical(user, current.incidentCommanderId, current.technicalLeadId)) {
      throw new ForbiddenException("You cannot update this task.");
    }
    const saved = await this.prisma.majorIncidentTask.update({
      where: { id: taskId },
      data: {
        status: dto.status,
        assigneeId: dto.assigneeId,
        completedAt: dto.status === TaskStatus.COMPLETED ? new Date() : undefined,
      },
    });
    return { data: saved };
  }

  async addNote(id: string, dto: NoteDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (dto.visibility === MajorNoteVisibility.STAKEHOLDER && !canCommunicate(user, current.incidentCommanderId)) {
      throw new ForbiddenException("You cannot publish stakeholder communication.");
    }
    if (!canAddNote(user, current.incidentCommanderId, current.technicalLeadId)) {
      throw new ForbiddenException("You cannot add notes.");
    }
    const note = await this.prisma.majorIncidentNote.create({
      data: { majorIncidentId: id, visibility: dto.visibility, content: dto.content.trim(), createdById: user.id },
      include: { createdBy: personSelect },
    });
    return { data: note };
  }

  async notes(id: string, user: AuthenticatedUser) {
    await this.ensure(id);
    const hideInternal = !canAddNote(user, null, null) && !isMajorManager(user);
    const rows = await this.prisma.majorIncidentNote.findMany({
      where: { majorIncidentId: id, ...(hideInternal ? { visibility: { in: [MajorNoteVisibility.STAKEHOLDER, MajorNoteVisibility.RESOLUTION] } } : {}) },
      include: { createdBy: personSelect },
      orderBy: { createdAt: "asc" },
    });
    return { data: rows };
  }

  async addCommunication(id: string, dto: CommunicationDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommunicate(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot send stakeholder updates.");
    const row = await this.prisma.majorIncidentCommunication.create({
      data: { majorIncidentId: id, templateKey: dto.templateKey, recipientGroup: dto.recipientGroup, message: dto.message.trim(), createdById: user.id, status: "SENT" },
      include: { createdBy: personSelect },
    });
    const managers = await this.prisma.user.findMany({
      where: { isActive: true, roles: { some: { role: { name: { in: ["INCIDENT_MANAGER", "MAJOR_INCIDENT_MANAGER", "BUSINESS_STAKEHOLDER"] } } } } },
      select: { id: true },
    });
    for (const manager of managers) {
      await this.prisma.notification.create({
        data: { userId: manager.id, title: `${current.majorIncidentNumber} ${dto.templateKey}`, body: dto.message.slice(0, 240), link: `/major-incidents/${id}` },
      });
    }
    return { data: row };
  }

  async communications(id: string) {
    await this.ensure(id);
    return { data: await this.prisma.majorIncidentCommunication.findMany({ where: { majorIncidentId: id }, include: { createdBy: personSelect }, orderBy: { createdAt: "asc" } }) };
  }

  async addInvestigation(id: string, dto: InvestigationDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canEditTechnical(user, current.incidentCommanderId, current.technicalLeadId)) throw new ForbiddenException("You cannot update the investigation.");
    const row = await this.prisma.majorIncidentInvestigation.create({
      data: { majorIncidentId: id, kind: dto.kind, notes: dto.notes.trim(), relatedChangeId: dto.relatedChangeId ?? null, createdById: user.id },
      include: { createdBy: personSelect, relatedChange: { select: { id: true, number: true, shortDescription: true } } },
    });
    return { data: row };
  }

  async addDecision(id: string, dto: DecisionDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot record decisions.");
    const row = await this.prisma.majorIncidentDecision.create({
      data: { majorIncidentId: id, decision: dto.decision.trim(), decidedById: user.id },
      include: { decidedBy: personSelect },
    });
    await this.prisma.majorIncidentNote.create({
      data: { majorIncidentId: id, visibility: MajorNoteVisibility.DECISION, content: dto.decision.trim(), createdById: user.id },
    });
    return { data: row };
  }

  async addBridge(id: string, dto: BridgeDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot update bridge details.");
    const row = await this.prisma.majorIncidentBridge.create({
      data: { majorIncidentId: id, bridgeNumber: dto.bridgeNumber.trim(), details: dto.details ?? null, openedById: user.id },
    });
    return { data: row };
  }

  async resolve(id: string, dto: ResolveDto, user: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.mutable(tx, id, dto.version);
      if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot resolve this major incident.");
      if (!transitionAllowed(current.state, MajorIncidentState.RESOLVED, current.pirRequired, current.pirStatus)) {
        throw new BadRequestException(`Cannot resolve a major incident from ${current.state}. Move it to Monitoring first.`);
      }
      const restoredAt = dto.serviceRestoredAt ? new Date(dto.serviceRestoredAt) : new Date();
      await tx.majorIncident.update({
        where: { id },
        data: {
          state: MajorIncidentState.RESOLVED,
          resolutionCode: dto.resolutionCode,
          resolutionNotes: dto.resolutionNotes.trim(),
          restorationSummary: dto.restorationSummary.trim(),
          serviceRestoredAt: current.serviceRestoredAt ?? restoredAt,
          serviceValidationStatus: dto.serviceValidationStatus ?? "Validated by the Incident Commander",
          customerConfirmation: dto.customerConfirmation ?? null,
          resolvedById: user.id,
          resolvedAt: new Date(),
          updatedById: user.id,
          version: { increment: 1 },
        },
      });
      await tx.majorIncidentHistory.create({
        data: { majorIncidentId: id, fieldName: "state", oldValue: current.state, newValue: MajorIncidentState.RESOLVED, comment: dto.resolutionNotes, changedById: user.id },
      });
      await tx.majorIncidentNote.create({
        data: { majorIncidentId: id, visibility: MajorNoteVisibility.RESOLUTION, content: dto.restorationSummary.trim(), createdById: user.id },
      });
      await this.syncLinkedIncidents(tx, current, user.id, dto.restorationSummary.trim());
    });
    return this.get(id);
  }

  async reopen(id: string, dto: ReopenDto, user: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.mutable(tx, id, dto.version);
      if (!canCommand(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot reopen this major incident.");
      if (!transitionAllowed(current.state, MajorIncidentState.INVESTIGATING, current.pirRequired, current.pirStatus)) {
        throw new BadRequestException("This major incident cannot be reopened.");
      }
      await this.applyState(tx, current, MajorIncidentState.INVESTIGATING, user.id, dto.comment);
      const incidentIds = await this.linkedIncidentIds(tx, current);
      const incidents = await tx.incident.findMany({ where: { id: { in: incidentIds } }, select: { assignedToId: true, ticketNumber: true } });
      for (const incident of incidents) {
        if (!incident.assignedToId) continue;
        await tx.notification.create({
          data: { userId: incident.assignedToId, title: `${current.majorIncidentNumber} reopened`, body: dto.comment, link: `/major-incidents/${id}` },
        });
      }
    });
    return this.get(id);
  }

  async savePir(id: string, dto: PirDto, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    const approving = dto.status === MajorPirStatus.APPROVED;
    if (approving && !canReviewPir(user, current.incidentCommanderId)) throw new ForbiddenException("You cannot approve the PIR.");
    if (!approving && !canReviewPir(user, current.incidentCommanderId) && !canCommand(user, current.incidentCommanderId)) {
      throw new ForbiddenException("You cannot update the PIR.");
    }
    await this.prisma.$transaction(async (tx) => {
      const pir = await tx.majorIncidentPir.upsert({
        where: { majorIncidentId: id },
        create: { majorIncidentId: id, ...pirData(dto), approvedById: approving ? user.id : null },
        update: { ...pirData(dto), approvedById: approving ? user.id : undefined },
      });
      await tx.majorIncident.update({
        where: { id },
        data: { pirStatus: dto.status ?? current.pirStatus, updatedById: user.id, version: { increment: 1 } },
      });
      for (const action of dto.actions ?? []) {
        if (action.id) {
          await tx.majorIncidentAction.updateMany({
            where: { id: action.id, majorIncidentId: id },
            data: {
              description: action.description,
              actionType: action.actionType,
              ownerId: action.ownerId ?? null,
              assignmentGroupId: action.assignmentGroupId ?? null,
              priority: action.priority,
              dueDate: action.dueDate ? new Date(action.dueDate) : null,
              status: action.status,
              completedAt: action.status === "COMPLETED" ? new Date() : null,
              verification: action.verification ?? null,
              relatedChangeId: action.relatedChangeId ?? null,
            },
          });
        } else {
          const number = await nextSequence(tx, "major.actionPrefix", "MIACT");
          await tx.majorIncidentAction.create({
            data: {
              majorIncidentId: id,
              pirId: pir.id,
              number,
              description: action.description,
              actionType: action.actionType,
              ownerId: action.ownerId ?? null,
              assignmentGroupId: action.assignmentGroupId ?? null,
              priority: action.priority ?? Priority.P3,
              dueDate: action.dueDate ? new Date(action.dueDate) : null,
              status: action.status ?? "OPEN",
              verification: action.verification ?? null,
              relatedChangeId: action.relatedChangeId ?? null,
            },
          });
        }
      }
    });
    return this.get(id);
  }

  async history(id: string) {
    await this.ensure(id);
    const rows = await this.prisma.majorIncidentHistory.findMany({
      where: { majorIncidentId: id },
      include: { changedBy: personSelect },
      orderBy: { changedAt: "asc" },
    });
    return { data: rows };
  }

  async upload(id: string, file: { originalname: string; mimetype: string; size: number; buffer: Buffer }, user: AuthenticatedUser) {
    const current = await this.ensure(id);
    if (!canEditTechnical(user, current.incidentCommanderId, current.technicalLeadId)) throw new ForbiddenException("You cannot upload evidence.");
    assertSafeUpload(file, 10_000_000, ["application/pdf", "image/png", "image/jpeg", "text/plain", "text/csv"]);
    const stored = await this.storage.save(file.buffer, file.originalname);
    const row = await this.prisma.majorIncidentAttachment.create({
      data: { majorIncidentId: id, fileName: file.originalname, storageKey: stored.storageKey, contentType: file.mimetype, fileSize: stored.size, uploadedById: user.id },
    });
    return { data: row };
  }

  async openAttachment(id: string, attachmentId: string) {
    const row = await this.prisma.majorIncidentAttachment.findFirst({ where: { id: attachmentId, majorIncidentId: id } });
    if (!row) throw new NotFoundException("Attachment not found.");
    return { row, stream: this.storage.open(row.storageKey) };
  }

  async retryOutbox(user: AuthenticatedUser) {
    if (!isMajorManager(user)) throw new ForbiddenException("Only an Incident Manager can retry major incident creation.");
    const rows = await this.prisma.majorIncidentOutbox.findMany({
      where: { OR: [{ status: MajorOutboxStatus.PENDING }, { status: MajorOutboxStatus.FAILED, attempts: { lt: 5 } }] },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    const results: Array<{ id: string; status: string; error?: string }> = [];
    for (const row of rows) {
      try {
        await this.prisma.$transaction(async (tx) => {
          if (row.trigger === "SIMULATED_FAILURE" && process.env.NODE_ENV !== "production" && row.attempts < 1) {
            throw new Error("simulated processing failure");
          }
          const incident = await tx.incident.findUnique({ where: { id: row.incidentId } });
          if (!incident || incident.archivedAt) throw new Error("Source incident no longer exists.");
          await syncMajorIncident(tx, incident, incident.updatedById, row.trigger, row.id);
        });
        results.push({ id: row.id, status: "PROCESSED" });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Processing failed";
        await this.prisma.majorIncidentOutbox.update({
          where: { id: row.id },
          data: { status: MajorOutboxStatus.FAILED, attempts: { increment: 1 }, lastError: message },
        });
        results.push({ id: row.id, status: "FAILED", error: message });
      }
    }
    return { data: results };
  }

  async reports() {
    const summary = await this.summary();
    const [ack, investigation, restore, recurrence, causes, changes, actions, sla] = await Promise.all([
      this.prisma.$queryRaw<Array<{ minutes: number | null }>>`SELECT AVG(EXTRACT(EPOCH FROM (acknowledged_at - declared_at)) / 60) AS minutes FROM major_incidents WHERE acknowledged_at IS NOT NULL`,
      this.prisma.$queryRaw<Array<{ minutes: number | null }>>`SELECT AVG(EXTRACT(EPOCH FROM (investigation_started_at - declared_at)) / 60) AS minutes FROM major_incidents WHERE investigation_started_at IS NOT NULL`,
      this.prisma.$queryRaw<Array<{ minutes: number | null }>>`SELECT AVG(EXTRACT(EPOCH FROM (service_restored_at - declared_at)) / 60) AS minutes FROM major_incidents WHERE service_restored_at IS NOT NULL`,
      this.prisma.$queryRaw<Array<{ service: string | null; count: number }>>`
        SELECT bs.name AS service, COUNT(*)::int AS count
        FROM major_incidents mi LEFT JOIN business_services bs ON bs.id = mi.business_service_id
        GROUP BY bs.name HAVING COUNT(*) > 1 ORDER BY count DESC`,
      this.prisma.$queryRaw<Array<{ cause: string | null; count: number }>>`
        SELECT root_cause AS cause, COUNT(*)::int AS count FROM major_incident_pirs WHERE root_cause IS NOT NULL GROUP BY root_cause ORDER BY count DESC`,
      this.prisma.$queryRaw<Array<{ number: string; major_incident_number: string }>>`
        SELECT cr.number, mi.major_incident_number
        FROM major_incident_investigations inv
        JOIN change_requests cr ON cr.id = inv.related_change_id
        JOIN major_incidents mi ON mi.id = inv.major_incident_id`,
      this.prisma.majorIncidentAction.groupBy({ by: ["status"], _count: { _all: true } }),
      this.slaCompliance(),
    ]);
    return {
      data: {
        ...summary.data,
        averageAcknowledgementMinutes: Number(ack[0]?.minutes ?? 0),
        averageInvestigationStartMinutes: Number(investigation[0]?.minutes ?? 0),
        meanTimeToRestoreMinutes: Number(restore[0]?.minutes ?? 0),
        recurrence,
        rootCauses: causes,
        associatedChanges: changes,
        correctiveActions: actions.map((row) => ({ status: row.status, count: row._count._all })),
        slaCompliance: sla,
      },
    };
  }

  private async slaCompliance() {
    const [targets, records, calendar] = await Promise.all([
      this.prisma.majorIncidentSlaTarget.findMany(),
      this.prisma.majorIncident.findMany({ where: { state: { not: MajorIncidentState.CANCELLED } } }),
      this.calendar(),
    ]);
    const now = new Date();
    let met = 0;
    let breached = 0;
    for (const record of records) {
      for (const reading of clocksFor(record, targets).map((clock) => readSla(clock, now, calendar))) {
        if (!reading.complete && !reading.breached) continue;
        if (reading.breached) breached += 1;
        else met += 1;
      }
    }
    const total = met + breached;
    return { met, breached, percent: total === 0 ? 100 : Math.round((met / total) * 1000) / 10 };
  }

  private where(query: MajorIncidentQueryDto, user: AuthenticatedUser): Prisma.MajorIncidentWhereInput {
    const and: Prisma.MajorIncidentWhereInput[] = [];
    if (query.view === "active") and.push({ state: { in: ACTIVE_STATES } });
    if (query.view === "mine") {
      and.push({ OR: [{ incidentCommanderId: user.id }, { createdById: user.id }, { technicalLeadId: user.id }, { teamMembers: { some: { userId: user.id } } }] });
    }
    if (query.view === "pending_assignment") and.push({ incidentCommanderId: null, state: { notIn: [MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED] } });
    if (query.view === "pending_ack") and.push({ acknowledgedAt: null, state: { in: [MajorIncidentState.NEW, MajorIncidentState.DECLARED] } });
    if (query.view === "in_progress") and.push({ state: { in: [MajorIncidentState.INVESTIGATING, MajorIncidentState.MITIGATING, MajorIncidentState.MONITORING] } });
    if (query.view === "resolved") and.push({ state: { in: [MajorIncidentState.RESOLVED, MajorIncidentState.PENDING_PIR] } });
    if (query.view === "closed") and.push({ state: MajorIncidentState.CLOSED });
    if (query.search) {
      and.push({ OR: [
        { majorIncidentNumber: { contains: query.search, mode: "insensitive" } },
        { shortDescription: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
        { sourceIncident: { ticketNumber: { contains: query.search, mode: "insensitive" } } },
      ] });
    }
    if (query.majorIncidentNumber) and.push({ majorIncidentNumber: { contains: query.majorIncidentNumber, mode: "insensitive" } });
    if (query.shortDescription) and.push({ shortDescription: { contains: query.shortDescription, mode: "insensitive" } });
    if (query.sourceIncidentNumber) and.push({ sourceIncident: { ticketNumber: { contains: query.sourceIncidentNumber, mode: "insensitive" } } });
    if (query.priority) and.push({ priority: query.priority });
    if (query.severity) and.push({ severity: query.severity });
    if (query.businessServiceId === "unassigned") and.push({ businessServiceId: null });
    else if (query.businessServiceId) and.push({ businessServiceId: query.businessServiceId });
    if (query.configurationItemId) and.push({ primaryConfigurationItemId: query.configurationItemId });
    if (query.impactedUsersMin || query.impactedUsersMax) {
      and.push({ impactedUsers: { gte: query.impactedUsersMin ? Number(query.impactedUsersMin) : undefined, lte: query.impactedUsersMax ? Number(query.impactedUsersMax) : undefined } });
    }
    if (query.incidentCommanderId) and.push({ incidentCommanderId: query.incidentCommanderId });
    if (query.assignmentGroupId === "unassigned") and.push({ assignmentGroupId: null });
    else if (query.assignmentGroupId) and.push({ assignmentGroupId: query.assignmentGroupId });
    if (query.categoryId === "unassigned") and.push({ categoryId: null });
    else if (query.categoryId) and.push({ categoryId: query.categoryId });
    if (query.state) and.push({ state: query.state });
    if (query.declaredFrom || query.declaredTo) and.push({ declaredAt: range(query.declaredFrom, query.declaredTo) });
    if (query.acknowledgedFrom || query.acknowledgedTo) and.push({ acknowledgedAt: range(query.acknowledgedFrom, query.acknowledgedTo) });
    if (query.resolvedFrom || query.resolvedTo) and.push({ resolvedAt: range(query.resolvedFrom, query.resolvedTo) });
    if (query.createdById) and.push({ createdById: query.createdById });
    if (query.createdFrom || query.createdTo) and.push({ createdAt: range(query.createdFrom, query.createdTo) });
    if (query.updatedById) and.push({ updatedById: query.updatedById });
    if (query.updatedFrom || query.updatedTo) and.push({ updatedAt: range(query.updatedFrom, query.updatedTo) });
    return and.length ? { AND: and } : {};
  }

  private async load(id: string) {
    const record = await this.prisma.majorIncident.findUnique({
      where: { id },
      include: {
        ...listInclude,
        declaredBy: personSelect,
        technicalLead: personSelect,
        resolvedBy: personSelect,
        category: true,
        subcategory: true,
        parent: { select: { id: true, majorIncidentNumber: true, state: true } },
        children: { select: { id: true, majorIncidentNumber: true, state: true, shortDescription: true } },
        relatedIncidents: { include: { incident: { select: { id: true, ticketNumber: true, shortDescription: true, priority: true, status: true, createdAt: true, assignedTo: personSelect, resolutionCode: true } } } },
        teamMembers: { include: { user: personSelect, assignmentGroup: true }, orderBy: { assignedAt: "asc" } },
        tasks: { include: { assignee: personSelect }, orderBy: { createdAt: "asc" } },
        notes: { include: { createdBy: personSelect }, orderBy: { createdAt: "asc" } },
        communications: { include: { createdBy: personSelect }, orderBy: { createdAt: "asc" } },
        investigations: { include: { createdBy: personSelect, relatedChange: { select: { id: true, number: true, shortDescription: true } } }, orderBy: { createdAt: "asc" } },
        decisions: { include: { decidedBy: personSelect }, orderBy: { decidedAt: "asc" } },
        bridges: { orderBy: { openedAt: "desc" } },
        pir: { include: { owner: personSelect, approvedBy: personSelect } },
        actions: { include: { owner: personSelect, assignmentGroup: true, relatedChange: { select: { id: true, number: true } } }, orderBy: { createdAt: "asc" } },
        attachments: { include: { uploadedBy: personSelect }, orderBy: { uploadedAt: "desc" } },
        history: { include: { changedBy: personSelect }, orderBy: { changedAt: "asc" } },
      },
    });
    if (!record) throw new NotFoundException("Major incident not found.");
    return record;
  }

  private async ensure(id: string) {
    const record = await this.prisma.majorIncident.findUnique({ where: { id } });
    if (!record) throw new NotFoundException("Major incident not found.");
    return record;
  }

  private async mutable(tx: Prisma.TransactionClient, id: string, version: number) {
    const current = await tx.majorIncident.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Major incident not found.");
    if (current.version !== version) throw new ConflictException("This major incident was updated by someone else. Reload and try again.");
    if (current.state === MajorIncidentState.CLOSED || current.state === MajorIncidentState.CANCELLED) {
      throw new BadRequestException("Closed and cancelled major incidents cannot be changed.");
    }
    return current;
  }

  private async applyState(tx: Prisma.TransactionClient, current: MajorIncident, state: MajorIncidentState, actorId: string, comment: string | null) {
    const now = new Date();
    await tx.majorIncident.update({
      where: { id: current.id },
      data: {
        state,
        acknowledgedAt: state === MajorIncidentState.ACKNOWLEDGED ? current.acknowledgedAt ?? now : undefined,
        investigationStartedAt: state === MajorIncidentState.INVESTIGATING ? current.investigationStartedAt ?? now : undefined,
        mitigationStartedAt: state === MajorIncidentState.MITIGATING ? current.mitigationStartedAt ?? now : undefined,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    await tx.majorIncidentHistory.create({
      data: { majorIncidentId: current.id, fieldName: "state", oldValue: current.state, newValue: state, comment, changedById: actorId },
    });
    await tx.notification.create({
      data: {
        userId: current.incidentCommanderId ?? actorId,
        title: `${current.majorIncidentNumber} is ${state}`,
        body: comment ?? current.shortDescription,
        link: `/major-incidents/${current.id}`,
      },
    });
  }

  private async linkedIncidentIds(tx: Prisma.TransactionClient, current: MajorIncident) {
    const related = await tx.majorIncidentRelatedIncident.findMany({ where: { majorIncidentId: current.id }, select: { incidentId: true } });
    return [...new Set([current.sourceIncidentId, ...related.map((row) => row.incidentId)].filter((id): id is string => Boolean(id)))];
  }

  private async syncLinkedIncidents(tx: Prisma.TransactionClient, current: MajorIncident, actorId: string, summary: string) {
    const ids = await this.linkedIncidentIds(tx, current);
    for (const incidentId of ids) {
      await tx.incidentNote.create({
        data: {
          incidentId,
          noteType: NoteType.ADDITIONAL_COMMENT,
          content: `Major incident ${current.majorIncidentNumber} was resolved. ${summary}`,
          createdById: actorId,
        },
      });
      await tx.incidentHistory.create({
        data: {
          incidentId,
          fieldName: "majorIncident",
          oldValue: null,
          newValue: current.majorIncidentNumber,
          actionType: "UPDATED",
          changedById: actorId,
        },
      });
    }
  }

  private async scanSla(record: MajorIncident) {
    const [targets, calendar] = await Promise.all([this.prisma.majorIncidentSlaTarget.findMany(), this.calendar()]);
    const readings = clocksFor(record, targets).map((clock) => readSla(clock, new Date(), calendar));
    for (const reading of readings) {
      const kind = reading.breached ? SlaNoticeKind.BREACH : reading.warning ? SlaNoticeKind.WARNING : null;
      if (!kind || record.state === MajorIncidentState.CANCELLED) continue;
      try {
        await this.prisma.majorIncidentSlaNotice.create({ data: { majorIncidentId: record.id, metric: reading.metric, kind } });
        const managers = await this.prisma.user.findMany({
          where: { isActive: true, roles: { some: { role: { name: { in: ["INCIDENT_MANAGER", "MAJOR_INCIDENT_MANAGER"] } } } } },
          select: { id: true },
        });
        for (const manager of managers) {
          await this.prisma.notification.create({
            data: {
              userId: manager.id,
              title: `${record.majorIncidentNumber} SLA ${kind.toLowerCase()}: ${reading.metric}`,
              body: `Target ${reading.targetMinutes} minutes, actual ${reading.actualMinutes ?? "open"} minutes.`,
              link: `/major-incidents/${record.id}`,
            },
          });
        }
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      }
    }
    return readings;
  }

  private async calendar(): Promise<BusinessCalendar> {
    const rows = await this.prisma.appSetting.findMany({
      where: { key: { in: ["major.useBusinessHours", "major.businessStartHour", "major.businessEndHour", "major.businessDays", "ui.timeZone"] } },
    });
    const value = (key: string, fallback: string) => rows.find((row) => row.key === key)?.value ?? fallback;
    return {
      useBusinessHours: value("major.useBusinessHours", "false") === "true",
      startHour: Number(value("major.businessStartHour", "9")),
      endHour: Number(value("major.businessEndHour", "17")),
      days: value("major.businessDays", "1,2,3,4,5").split(",").map((day) => Number(day)),
      timeZone: value("ui.timeZone", "UTC"),
    };
  }
}

function range(from?: string, to?: string): Prisma.DateTimeFilter {
  return { gte: from ? new Date(from) : undefined, lte: to ? new Date(to) : undefined };
}

function pirData(dto: PirDto) {
  return {
    ownerId: dto.ownerId ?? null,
    pirDate: dto.pirDate ? new Date(dto.pirDate) : null,
    summary: dto.summary ?? null,
    rootCause: dto.rootCause ?? null,
    contributingFactors: dto.contributingFactors ?? null,
    detectionGaps: dto.detectionGaps ?? null,
    responseEffectiveness: dto.responseEffectiveness ?? null,
    businessImpact: dto.businessImpact ?? null,
    customerImpact: dto.customerImpact ?? null,
    recoveryDetails: dto.recoveryDetails ?? null,
    whatHappened: dto.whatHappened ?? null,
    whyItHappened: dto.whyItHappened ?? null,
    whatWentWell: dto.whatWentWell ?? null,
    whatWentWrong: dto.whatWentWrong ?? null,
    lessonsLearned: dto.lessonsLearned ?? null,
    status: dto.status ?? MajorPirStatus.IN_PROGRESS,
  };
}

function person(user: { id: string; firstName: string; lastName: string; email?: string } | null) {
  if (!user) return null;
  return { id: user.id, name: `${user.firstName} ${user.lastName}`, email: user.email };
}

function presentList(row: Prisma.MajorIncidentGetPayload<{ include: typeof listInclude }>) {
  return {
    id: row.id,
    majorIncidentNumber: row.majorIncidentNumber,
    shortDescription: row.shortDescription,
    sourceIncidentId: row.sourceIncidentId,
    sourceIncidentNumber: row.sourceIncident?.ticketNumber ?? null,
    sourceIncidentStatus: row.sourceIncident?.status ?? null,
    priority: row.priority,
    severity: row.severity,
    businessService: row.businessService,
    configurationItem: row.configurationItem,
    impactedUsers: row.impactedUsers,
    incidentCommander: person(row.incidentCommander),
    assignmentGroup: row.assignmentGroup,
    state: row.state,
    reviewRequired: row.reviewRequired,
    declaredAt: row.declaredAt,
    acknowledgedAt: row.acknowledgedAt,
    resolvedAt: row.resolvedAt,
    createdBy: person(row.createdBy),
    createdAt: row.createdAt,
    updatedBy: person(row.updatedBy),
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

function presentDetail(row: Awaited<ReturnType<MajorIncidentsService["load"]>>) {
  const declared = row.declaredAt.getTime();
  return {
    ...presentList(row),
    description: row.description,
    declarationType: row.declarationType,
    declarationReason: row.declarationReason,
    triggerEvent: row.triggerEvent,
    declaredBy: person(row.declaredBy),
    technicalLead: person(row.technicalLead),
    resolvedBy: person(row.resolvedBy),
    category: row.category,
    subcategory: row.subcategory,
    parent: row.parent,
    children: row.children,
    businessImpact: row.businessImpact,
    technicalImpact: row.technicalImpact,
    customerImpact: row.customerImpact,
    affectedLocations: row.affectedLocations,
    affectedServices: row.affectedServices,
    affectedApplications: row.affectedApplications,
    serviceAvailability: row.serviceAvailability,
    estimatedBusinessImpact: row.estimatedBusinessImpact,
    impactDescription: row.impactDescription,
    symptoms: row.symptoms,
    workaround: row.workaround,
    communicationPlan: row.communicationPlan,
    communicationFrequency: row.communicationFrequency,
    customerCommunicationRequired: row.customerCommunicationRequired,
    escalationLevel: row.escalationLevel,
    escalationReason: row.escalationReason,
    reviewReason: row.reviewReason,
    investigationStartedAt: row.investigationStartedAt,
    mitigationStartedAt: row.mitigationStartedAt,
    serviceRestoredAt: row.serviceRestoredAt,
    restorationSummary: row.restorationSummary,
    resolutionCode: row.resolutionCode,
    resolutionNotes: row.resolutionNotes,
    serviceValidationStatus: row.serviceValidationStatus,
    customerConfirmation: row.customerConfirmation,
    pirRequired: row.pirRequired,
    pirStatus: row.pirStatus,
    elapsedMinutes: Math.round(elapsedMinutes(row.declaredAt, row.resolvedAt ?? new Date(), { useBusinessHours: false, startHour: 0, endHour: 24, days: [0, 1, 2, 3, 4, 5, 6], timeZone: "UTC" })),
    declaredAtMs: declared,
    relatedIncidents: row.relatedIncidents.map((link) => ({
      id: link.incident.id,
      ticketNumber: link.incident.ticketNumber,
      shortDescription: link.incident.shortDescription,
      priority: link.incident.priority,
      assignedTo: person(link.incident.assignedTo),
      status: link.incident.status,
      createdAt: link.incident.createdAt,
      resolutionStatus: link.incident.resolutionCode,
    })),
    teamMembers: row.teamMembers.map((member) => ({ ...member, user: person(member.user) })),
    tasks: row.tasks.map((task) => ({ ...task, assignee: person(task.assignee) })),
    notes: row.notes.map((note) => ({ ...note, createdBy: person(note.createdBy) })),
    communications: row.communications.map((item) => ({ ...item, createdBy: person(item.createdBy) })),
    investigations: row.investigations.map((item) => ({ ...item, createdBy: person(item.createdBy) })),
    decisions: row.decisions.map((item) => ({ ...item, decidedBy: person(item.decidedBy) })),
    bridges: row.bridges,
    pir: row.pir ? { ...row.pir, owner: person(row.pir.owner), approvedBy: person(row.pir.approvedBy) } : null,
    actions: row.actions.map((action) => ({ ...action, owner: person(action.owner) })),
    attachments: row.attachments.map((item) => ({ ...item, uploadedBy: person(item.uploadedBy) })),
    history: row.history.map((item) => ({ ...item, changedBy: person(item.changedBy) })),
    sourceIncident: row.sourceIncident,
  };
}
