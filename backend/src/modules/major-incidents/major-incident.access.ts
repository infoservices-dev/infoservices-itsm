import { RoleName } from "../../generated/prisma/client";
import { AuthenticatedUser } from "../../common/auth/authenticated-user";

const MANAGERS: RoleName[] = [RoleName.ITSM_ADMINISTRATOR, RoleName.MAJOR_INCIDENT_MANAGER, RoleName.INCIDENT_MANAGER];

export function hasRole(user: AuthenticatedUser, roles: RoleName[]): boolean {
  return roles.some((role) => user.roles.includes(role));
}

export function isMajorManager(user: AuthenticatedUser): boolean {
  return hasRole(user, MANAGERS);
}

export function canDeclare(user: AuthenticatedUser): boolean {
  return isMajorManager(user);
}

export function canCommand(user: AuthenticatedUser, commanderId: string | null): boolean {
  return isMajorManager(user) || (user.roles.includes(RoleName.INCIDENT_COMMANDER) && commanderId === user.id);
}

export function canEditTechnical(user: AuthenticatedUser, commanderId: string | null, technicalLeadId: string | null): boolean {
  return canCommand(user, commanderId)
    || (user.roles.includes(RoleName.TECHNICAL_LEAD) && technicalLeadId === user.id)
    || user.roles.includes(RoleName.SUPPORT_ENGINEER)
    || user.roles.includes(RoleName.SUPPORT_AGENT);
}

export function canAddNote(user: AuthenticatedUser, commanderId: string | null, technicalLeadId: string | null): boolean {
  return canEditTechnical(user, commanderId, technicalLeadId) || user.roles.includes(RoleName.COMMUNICATIONS_COORDINATOR);
}

export function canCommunicate(user: AuthenticatedUser, commanderId: string | null): boolean {
  return canCommand(user, commanderId) || user.roles.includes(RoleName.COMMUNICATIONS_COORDINATOR);
}

export function canReviewPir(user: AuthenticatedUser, commanderId: string | null): boolean {
  return isMajorManager(user) || user.roles.includes(RoleName.PIR_REVIEWER) || canCommand(user, commanderId);
}

export function canCancel(user: AuthenticatedUser): boolean {
  return isMajorManager(user);
}
