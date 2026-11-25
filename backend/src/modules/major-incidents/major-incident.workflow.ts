import { MajorIncidentState, MajorPirStatus, Priority, SlaMetric } from "../../generated/prisma/client";

export const ACTIVE_STATES: MajorIncidentState[] = [
  MajorIncidentState.NEW,
  MajorIncidentState.DECLARED,
  MajorIncidentState.ACKNOWLEDGED,
  MajorIncidentState.INVESTIGATING,
  MajorIncidentState.MITIGATING,
  MajorIncidentState.MONITORING,
];

const NEXT: Record<MajorIncidentState, MajorIncidentState[]> = {
  NEW: [MajorIncidentState.DECLARED, MajorIncidentState.ACKNOWLEDGED, MajorIncidentState.CANCELLED],
  DECLARED: [MajorIncidentState.ACKNOWLEDGED, MajorIncidentState.CANCELLED],
  ACKNOWLEDGED: [MajorIncidentState.INVESTIGATING, MajorIncidentState.CANCELLED],
  INVESTIGATING: [MajorIncidentState.MITIGATING, MajorIncidentState.CANCELLED],
  MITIGATING: [MajorIncidentState.INVESTIGATING, MajorIncidentState.MONITORING, MajorIncidentState.CANCELLED],
  MONITORING: [MajorIncidentState.INVESTIGATING, MajorIncidentState.RESOLVED, MajorIncidentState.CANCELLED],
  RESOLVED: [MajorIncidentState.INVESTIGATING, MajorIncidentState.PENDING_PIR, MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED],
  PENDING_PIR: [MajorIncidentState.INVESTIGATING, MajorIncidentState.CLOSED, MajorIncidentState.CANCELLED],
  CLOSED: [],
  CANCELLED: [],
};

export function transitionAllowed(
  from: MajorIncidentState,
  to: MajorIncidentState,
  pirRequired: boolean,
  pirStatus: MajorPirStatus,
): boolean {
  if (from === to) return true;
  if (!NEXT[from].includes(to)) return false;
  if (to === MajorIncidentState.CLOSED && pirRequired && pirStatus !== MajorPirStatus.APPROVED) return false;
  if (to === MajorIncidentState.CLOSED && from === MajorIncidentState.RESOLVED && pirRequired) return false;
  return true;
}

export interface BusinessCalendar {
  useBusinessHours: boolean;
  startHour: number;
  endHour: number;
  days: number[];
  timeZone: string;
}

export function elapsedMinutes(start: Date, end: Date, calendar: BusinessCalendar): number {
  if (end.getTime() <= start.getTime()) return 0;
  if (!calendar.useBusinessHours) return (end.getTime() - start.getTime()) / 60000;
  let minutes = 0;
  const cursor = new Date(start);
  cursor.setSeconds(0, 0);
  const cap = cursor.getTime() + 21 * 24 * 60 * 60 * 1000;
  while (cursor < end && cursor.getTime() < cap) {
    const parts = zonedParts(cursor, calendar.timeZone);
    if (calendar.days.includes(parts.weekday) && parts.hour >= calendar.startHour && parts.hour < calendar.endHour) {
      minutes += 1;
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return minutes;
}

function zonedParts(date: Date, timeZone: string): { weekday: number; hour: number } {
  const weekdayName = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(date));
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return { weekday: weekdays.indexOf(weekdayName), hour };
}

export interface SlaClock {
  metric: SlaMetric;
  targetMinutes: number;
  startedAt: Date | null;
  completedAt: Date | null;
}

export interface SlaReading {
  metric: SlaMetric;
  targetMinutes: number;
  actualMinutes: number | null;
  remainingMinutes: number | null;
  breached: boolean;
  warning: boolean;
  complete: boolean;
}

export function readSla(clock: SlaClock, now: Date, calendar: BusinessCalendar): SlaReading {
  if (!clock.startedAt) {
    return {
      metric: clock.metric,
      targetMinutes: clock.targetMinutes,
      actualMinutes: null,
      remainingMinutes: null,
      breached: false,
      warning: false,
      complete: false,
    };
  }
  const end = clock.completedAt ?? now;
  const actual = elapsedMinutes(clock.startedAt, end, calendar);
  const remaining = clock.completedAt ? 0 : Math.max(0, clock.targetMinutes - actual);
  const breached = actual > clock.targetMinutes;
  const warning = !clock.completedAt && !breached && remaining <= clock.targetMinutes * 0.25;
  return {
    metric: clock.metric,
    targetMinutes: clock.targetMinutes,
    actualMinutes: Math.round(actual * 10) / 10,
    remainingMinutes: Math.round(remaining * 10) / 10,
    breached,
    warning,
    complete: Boolean(clock.completedAt),
  };
}

export function clocksFor(
  record: {
    priority: Priority;
    declaredAt: Date;
    acknowledgedAt: Date | null;
    commanderAssignedAt: Date | null;
    investigationStartedAt: Date | null;
    mitigationStartedAt: Date | null;
    serviceRestoredAt: Date | null;
    resolvedAt: Date | null;
    pirStatus: MajorPirStatus;
  },
  targets: Array<{ priority: Priority; metric: SlaMetric; targetMinutes: number }>,
): SlaClock[] {
  const forPriority = targets.filter((target) => target.priority === record.priority);
  const completedPir = record.pirStatus === MajorPirStatus.APPROVED ? record.resolvedAt : null;
  const points: Record<SlaMetric, { startedAt: Date | null; completedAt: Date | null }> = {
    ACKNOWLEDGE: { startedAt: record.declaredAt, completedAt: record.acknowledgedAt },
    ASSIGN_COMMANDER: { startedAt: record.declaredAt, completedAt: record.commanderAssignedAt },
    START_INVESTIGATION: { startedAt: record.declaredAt, completedAt: record.investigationStartedAt },
    START_MITIGATION: { startedAt: record.declaredAt, completedAt: record.mitigationStartedAt },
    RESTORE_SERVICE: { startedAt: record.declaredAt, completedAt: record.serviceRestoredAt },
    COMPLETE_PIR: { startedAt: record.resolvedAt, completedAt: completedPir },
  };
  return forPriority.map((target) => ({
    metric: target.metric,
    targetMinutes: target.targetMinutes,
    ...points[target.metric],
  }));
}
