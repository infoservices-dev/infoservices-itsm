import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import {
  DeclarationType,
  MajorActionStatus,
  MajorActionType,
  MajorIncidentState,
  MajorNoteVisibility,
  MajorPirStatus,
  MajorTeamRole,
  ParticipationStatus,
  Priority,
  Severity,
  TaskStatus,
} from "../../generated/prisma/client";

const toInt = ({ value }: { value: unknown }) => (value === undefined || value === "" ? undefined : Number(value));
const blank = ({ value }: { value: unknown }) => (value === "" ? undefined : value);

export const MAJOR_VIEWS = ["all", "active", "mine", "pending_assignment", "pending_ack", "in_progress", "resolved", "closed"] as const;
const SORT_FIELDS = [
  "majorIncidentNumber",
  "shortDescription",
  "priority",
  "severity",
  "state",
  "declaredAt",
  "acknowledgedAt",
  "resolvedAt",
  "createdAt",
  "updatedAt",
  "impactedUsers",
] as const;

export class MajorIncidentQueryDto {
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() majorIncidentNumber?: string;
  @IsOptional() @IsString() shortDescription?: string;
  @IsOptional() @IsString() sourceIncidentNumber?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsEnum(Severity) severity?: Severity;
  @IsOptional() @ValidateIf((_, value) => value !== "unassigned") @IsUUID() businessServiceId?: string;
  @IsOptional() @IsUUID() configurationItemId?: string;
  @IsOptional() @IsString() impactedUsersMin?: string;
  @IsOptional() @IsString() impactedUsersMax?: string;
  @IsOptional() @IsUUID() incidentCommanderId?: string;
  @IsOptional() @ValidateIf((_, value) => value !== "unassigned") @IsUUID() assignmentGroupId?: string;
  @IsOptional() @ValidateIf((_, value) => value !== "unassigned") @IsUUID() categoryId?: string;
  @IsOptional() @IsEnum(MajorIncidentState) state?: MajorIncidentState;
  @IsOptional() @IsDateString() declaredFrom?: string;
  @IsOptional() @IsDateString() declaredTo?: string;
  @IsOptional() @IsDateString() acknowledgedFrom?: string;
  @IsOptional() @IsDateString() acknowledgedTo?: string;
  @IsOptional() @IsDateString() resolvedFrom?: string;
  @IsOptional() @IsDateString() resolvedTo?: string;
  @IsOptional() @IsUUID() createdById?: string;
  @IsOptional() @IsDateString() createdFrom?: string;
  @IsOptional() @IsDateString() createdTo?: string;
  @IsOptional() @IsUUID() updatedById?: string;
  @IsOptional() @IsDateString() updatedFrom?: string;
  @IsOptional() @IsDateString() updatedTo?: string;
  @IsOptional() @IsIn(SORT_FIELDS) sortBy?: (typeof SORT_FIELDS)[number];
  @IsOptional() @IsIn(["asc", "desc"]) sortOrder?: "asc" | "desc";
  @IsOptional() @Transform(toInt) @IsInt() @Min(1) page?: number;
  @IsOptional() @Transform(toInt) @IsIn([10, 25, 50, 100]) pageSize?: number;
  @IsOptional() @IsIn(MAJOR_VIEWS) view?: (typeof MAJOR_VIEWS)[number];
}

export class CreateMajorIncidentDto {
  @IsString() @MinLength(3) @MaxLength(200) shortDescription!: string;
  @IsString() @MinLength(3) description!: string;
  @IsOptional() @Transform(blank) @IsUUID() sourceIncidentId?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsEnum(Severity) severity?: Severity;
  @IsOptional() @Transform(blank) @IsUUID() categoryId?: string;
  @IsOptional() @Transform(blank) @IsUUID() subcategoryId?: string;
  @IsOptional() @Transform(blank) @IsUUID() businessServiceId?: string;
  @IsOptional() @Transform(blank) @IsUUID() configurationItemId?: string;
  @IsOptional() @Transform(blank) @IsUUID() assignmentGroupId?: string;
  @IsString() @MinLength(5) declarationReason!: string;
  @IsOptional() @IsEnum(DeclarationType) declarationType?: DeclarationType;
  @IsOptional() @Transform(toInt) @IsInt() @Min(0) impactedUsers?: number;
  @IsOptional() @IsString() affectedLocations?: string;
  @IsOptional() @IsString() businessImpact?: string;
}

export class UpdateMajorIncidentDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(200) shortDescription?: string;
  @IsOptional() @IsString() @MinLength(3) description?: string;
  @IsOptional() @Transform(blank) @IsUUID() parentMajorIncidentId?: string | null;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsEnum(Severity) severity?: Severity;
  @IsOptional() @Transform(blank) @IsUUID() categoryId?: string | null;
  @IsOptional() @Transform(blank) @IsUUID() subcategoryId?: string | null;
  @IsOptional() @Transform(blank) @IsUUID() businessServiceId?: string | null;
  @IsOptional() @Transform(blank) @IsUUID() configurationItemId?: string | null;
  @IsOptional() @Transform(blank) @IsUUID() assignmentGroupId?: string | null;
  @IsOptional() @Transform(blank) @IsUUID() technicalLeadId?: string | null;
  @IsOptional() @IsString() businessImpact?: string;
  @IsOptional() @IsString() technicalImpact?: string;
  @IsOptional() @IsString() customerImpact?: string;
  @IsOptional() @Transform(toInt) @IsInt() @Min(0) impactedUsers?: number;
  @IsOptional() @IsString() affectedLocations?: string;
  @IsOptional() @IsString() affectedServices?: string;
  @IsOptional() @IsString() affectedApplications?: string;
  @IsOptional() @IsString() serviceAvailability?: string;
  @IsOptional() @IsString() estimatedBusinessImpact?: string;
  @IsOptional() @IsString() impactDescription?: string;
  @IsOptional() @IsString() symptoms?: string;
  @IsOptional() @IsString() workaround?: string;
  @IsOptional() @IsString() communicationPlan?: string;
  @IsOptional() @IsString() communicationFrequency?: string;
  @IsOptional() @IsBoolean() customerCommunicationRequired?: boolean;
  @IsOptional() @Transform(toInt) @IsInt() @Min(0) escalationLevel?: number;
  @IsOptional() @IsString() escalationReason?: string;
  @IsOptional() @IsBoolean() pirRequired?: boolean;
  @IsOptional() @IsString() @MinLength(5) reviewJustification?: string;
}

export class VersionDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
}

export class StateDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
  @IsEnum(MajorIncidentState) state!: MajorIncidentState;
  @IsOptional() @IsString() @MaxLength(2000) comment?: string;
}

export class CommanderDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
  @IsUUID() incidentCommanderId!: string;
}

export class TeamMemberDto {
  @IsUUID() userId!: string;
  @IsEnum(MajorTeamRole) role!: MajorTeamRole;
  @IsOptional() @Transform(blank) @IsUUID() assignmentGroupId?: string;
  @IsOptional() @IsString() availability?: string;
  @IsOptional() @IsString() responsibilities?: string;
  @IsOptional() @IsEnum(ParticipationStatus) participationStatus?: ParticipationStatus;
}

export class RelatedIncidentDto {
  @IsUUID() incidentId!: string;
}

export class TaskDto {
  @IsString() @MinLength(3) title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @Transform(blank) @IsUUID() assigneeId?: string;
  @IsOptional() @IsDateString() dueAt?: string;
}

export class UpdateTaskDto {
  @IsOptional() @IsEnum(TaskStatus) status?: TaskStatus;
  @IsOptional() @Transform(blank) @IsUUID() assigneeId?: string | null;
}

export class NoteDto {
  @IsEnum(MajorNoteVisibility) visibility!: MajorNoteVisibility;
  @IsString() @MinLength(1) @MaxLength(8000) content!: string;
}

export class CommunicationDto {
  @IsString() @MinLength(2) templateKey!: string;
  @IsString() @MinLength(2) recipientGroup!: string;
  @IsString() @MinLength(3) message!: string;
}

export class InvestigationDto {
  @IsString() @MinLength(2) kind!: string;
  @IsString() @MinLength(3) notes!: string;
  @IsOptional() @Transform(blank) @IsUUID() relatedChangeId?: string;
}

export class ResolveDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
  @IsString() @MinLength(2) resolutionCode!: string;
  @IsString() @MinLength(5) resolutionNotes!: string;
  @IsString() @MinLength(5) restorationSummary!: string;
  @IsOptional() @IsDateString() serviceRestoredAt?: string;
  @IsOptional() @IsString() serviceValidationStatus?: string;
  @IsOptional() @IsString() customerConfirmation?: string;
}

export class ReopenDto {
  @Transform(toInt) @IsInt() @Min(1) version!: number;
  @IsString() @MinLength(5) comment!: string;
}

export class PirDto {
  @IsOptional() @Transform(blank) @IsUUID() ownerId?: string;
  @IsOptional() @IsDateString() pirDate?: string;
  @IsOptional() @IsString() summary?: string;
  @IsOptional() @IsString() rootCause?: string;
  @IsOptional() @IsString() contributingFactors?: string;
  @IsOptional() @IsString() detectionGaps?: string;
  @IsOptional() @IsString() responseEffectiveness?: string;
  @IsOptional() @IsString() businessImpact?: string;
  @IsOptional() @IsString() customerImpact?: string;
  @IsOptional() @IsString() recoveryDetails?: string;
  @IsOptional() @IsString() whatHappened?: string;
  @IsOptional() @IsString() whyItHappened?: string;
  @IsOptional() @IsString() whatWentWell?: string;
  @IsOptional() @IsString() whatWentWrong?: string;
  @IsOptional() @IsString() lessonsLearned?: string;
  @IsOptional() @IsEnum(MajorPirStatus) status?: MajorPirStatus;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PirActionDto) actions?: PirActionDto[];
}

export class PirActionDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @MinLength(3) description!: string;
  @IsEnum(MajorActionType) actionType!: MajorActionType;
  @IsOptional() @Transform(blank) @IsUUID() ownerId?: string;
  @IsOptional() @Transform(blank) @IsUUID() assignmentGroupId?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsEnum(MajorActionStatus) status?: MajorActionStatus;
  @IsOptional() @IsString() verification?: string;
  @IsOptional() @Transform(blank) @IsUUID() relatedChangeId?: string;
}

export class DecisionDto {
  @IsString() @MinLength(3) decision!: string;
}

export class BridgeDto {
  @IsString() @MinLength(2) bridgeNumber!: string;
  @IsOptional() @IsString() details?: string;
}
