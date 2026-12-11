export const statusLabels: Record<string, string> = {
  NEW: "New",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  ON_HOLD: "On Hold",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

export const priorityLabels: Record<string, string> = {
  P1: "P1 - VERY HIGH",
  P2: "P2 - HIGH",
  P3: "P3 - MEDIUM",
  P4: "P4 - LOW",
  P5: "P5 - VERY LOW",
};

const priorityMatrix: Record<string, Record<string, string>> = {
  HIGH: { HIGH: "P1", MEDIUM: "P2", LOW: "P3" },
  MEDIUM: { HIGH: "P2", MEDIUM: "P3", LOW: "P4" },
  LOW: { HIGH: "P3", MEDIUM: "P4", LOW: "P5" },
};

export function priorityFrom(impact?: string | null, urgency?: string | null): string {
  if (!impact || !urgency) return "—";
  return priorityMatrix[impact]?.[urgency] ?? "—";
}

export const severityLabels: Record<string, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const impactLabels: Record<string, string> = {
  HIGH: "1-HIGH",
  MEDIUM: "2-MEDIUM",
  LOW: "3-LOW",
};

export const urgencyLabels: Record<string, string> = impactLabels;

export const statuses = Object.keys(statusLabels);
export const priorities = Object.keys(priorityLabels);
export const severities = Object.keys(severityLabels);
export const impacts = ["HIGH", "MEDIUM", "LOW"];
export const urgencies = impacts;

export function label(map: Record<string, string>, value?: string | null): string {
  if (!value) return "—";
  return map[value] ?? value;
}
