import type { Person } from "../incidents/types";

export interface MajorIncidentListItem {
  id: string;
  majorIncidentNumber: string;
  shortDescription: string;
  sourceIncidentId: string | null;
  sourceIncidentNumber: string | null;
  priority: string;
  severity: string;
  businessService: { id: string; name: string } | null;
  configurationItem: { id: string; name: string } | null;
  impactedUsers: number;
  incidentCommander: Person | null;
  assignmentGroup: { id: string; name: string } | null;
  state: string;
  reviewRequired: boolean;
  declaredAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  createdBy: Person | null;
  createdAt: string;
  updatedBy: Person | null;
  updatedAt: string;
  version: number;
}

export interface SlaReading {
  metric: string;
  targetMinutes: number;
  actualMinutes: number | null;
  remainingMinutes: number | null;
  breached: boolean;
  warning: boolean;
  complete: boolean;
}

export interface MajorIncidentDetail extends MajorIncidentListItem {
  description: string;
  declarationType: string;
  declarationReason: string;
  triggerEvent: string;
  declaredBy: Person | null;
  technicalLead: Person | null;
  resolvedBy: Person | null;
  category: { id: string; name: string } | null;
  subcategory: { id: string; name: string } | null;
  parent: { id: string; majorIncidentNumber: string; state: string } | null;
  children: Array<{ id: string; majorIncidentNumber: string; state: string; shortDescription: string }>;
  businessImpact: string | null;
  technicalImpact: string | null;
  customerImpact: string | null;
  affectedLocations: string | null;
  affectedServices: string | null;
  affectedApplications: string | null;
  serviceAvailability: string | null;
  estimatedBusinessImpact: string | null;
  impactDescription: string | null;
  symptoms: string | null;
  workaround: string | null;
  communicationPlan: string | null;
  communicationFrequency: string | null;
  customerCommunicationRequired: boolean;
  escalationLevel: number;
  escalationReason: string | null;
  reviewReason: string | null;
  investigationStartedAt: string | null;
  mitigationStartedAt: string | null;
  serviceRestoredAt: string | null;
  restorationSummary: string | null;
  resolutionCode: string | null;
  resolutionNotes: string | null;
  serviceValidationStatus: string | null;
  customerConfirmation: string | null;
  pirRequired: boolean;
  pirStatus: string;
  elapsedMinutes: number;
  sourceIncident: { id: string; ticketNumber: string; status: string } | null;
  relatedIncidents: Array<{ id: string; ticketNumber: string; shortDescription: string; priority: string; assignedTo: Person | null; status: string; createdAt: string; resolutionStatus: string | null }>;
  teamMembers: Array<{ id: string; role: string; availability: string | null; responsibilities: string | null; participationStatus: string; assignedAt: string; acknowledgedAt: string | null; user: Person | null }>;
  tasks: Array<{ id: string; number: string; title: string; description: string | null; status: string; dueAt: string | null; assignee: Person | null }>;
  notes: Array<{ id: string; visibility: string; content: string; createdAt: string; createdBy: Person | null }>;
  communications: Array<{ id: string; templateKey: string; recipientGroup: string; message: string; status: string; createdAt: string; createdBy: Person | null }>;
  investigations: Array<{ id: string; kind: string; notes: string; createdAt: string; createdBy: Person | null; relatedChange: { id: string; number: string; shortDescription: string } | null }>;
  decisions: Array<{ id: string; decision: string; decidedAt: string; decidedBy: Person | null }>;
  bridges: Array<{ id: string; bridgeNumber: string; details: string | null; openedAt: string; closedAt: string | null }>;
  pir: { id: string; status: string; rootCause: string | null; lessonsLearned: string | null; whatHappened: string | null; whyItHappened: string | null; owner: Person | null } | null;
  actions: Array<{ id: string; number: string; description: string; actionType: string; status: string; dueDate: string | null; owner: Person | null }>;
  attachments: Array<{ id: string; fileName: string; uploadedAt: string; uploadedBy: Person | null }>;
  history: Array<{ id: string; fieldName: string; oldValue: string | null; newValue: string | null; comment: string | null; changedAt: string; changedBy: Person | null }>;
  sla: SlaReading[];
}

export interface MajorSummary {
  cards: Record<string, number>;
  byPriority: Array<{ label: string; count: number }>;
  byState: Array<{ label: string; count: number }>;
  byService: Array<{ id: string | null; label: string; count: number }>;
  byGroup: Array<{ id: string | null; label: string; count: number }>;
  byCategory: Array<{ id: string | null; label: string; count: number }>;
  byMonth: Array<{ month: string; count: number }>;
  meanTimeToAcknowledge: number;
  meanTimeToRestore: number;
  activeRecords: MajorIncidentListItem[];
  pendingReviews: MajorIncidentListItem[];
  recentlyResolved: MajorIncidentListItem[];
}
