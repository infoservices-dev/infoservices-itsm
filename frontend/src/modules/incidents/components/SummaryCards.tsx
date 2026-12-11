import AutorenewIcon from "@mui/icons-material/Autorenew";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import { Box } from "@mui/material";
import type { ReactNode } from "react";
import { MetricCard, metricTones, type MetricTone } from "../../../shared/components/MetricCard";

const OPEN = "NEW,ASSIGNED,IN_PROGRESS,ON_HOLD";

type Queue = { assignedTo?: string; assignmentGroupId?: string; createdBy?: string };

type Card = {
  key: string;
  label: string;
  tone: MetricTone;
  icon: ReactNode;
  status?: string;
  queue?: Queue;
};

const cards: Card[] = [
  { key: "total", label: "Total Incidents", tone: metricTones.indigo, status: "", icon: <ConfirmationNumberOutlinedIcon fontSize="small" /> },
  { key: "open", label: "Open Incidents", tone: metricTones.amber, status: OPEN, icon: <InboxOutlinedIcon fontSize="small" /> },
  { key: "inProgress", label: "In Progress", tone: metricTones.cyan, status: "IN_PROGRESS", icon: <AutorenewIcon fontSize="small" /> },
  { key: "resolved", label: "Resolved", tone: metricTones.green, status: "RESOLVED", icon: <CheckCircleOutlinedIcon fontSize="small" /> },
  { key: "assignedToMe", label: "Assigned to Me", tone: metricTones.violet, queue: { assignedTo: "me" }, icon: <PersonOutlinedIcon fontSize="small" /> },
  { key: "assignedToMyGroup", label: "Assigned to My Group", tone: metricTones.teal, queue: { assignmentGroupId: "mine" }, icon: <GroupsOutlinedIcon fontSize="small" /> },
  { key: "unassignedIncidents", label: "Unassigned Incidents", tone: metricTones.slate, queue: { assignedTo: "unassigned" }, icon: <PersonOffOutlinedIcon fontSize="small" /> },
  { key: "createdByMe", label: "Created by Me", tone: metricTones.rose, queue: { createdBy: "me" }, icon: <EditOutlinedIcon fontSize="small" /> },
];

function sameFilter(current: string, expected: string): boolean {
  const normalize = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean).sort().join(",");
  return normalize(current) === normalize(expected);
}

function queueSelected(queue: Queue, current: Queue, view: string): boolean {
  const keys = ["assignedTo", "assignmentGroupId", "createdBy"] as const;
  const hasFilter = keys.some((key) => current[key]);
  if (hasFilter) return keys.every((key) => (current[key] ?? "") === (queue[key] ?? ""));
  if (queue.assignedTo === "me" && view === "mine") return true;
  if (queue.assignmentGroupId === "mine" && view === "group") return true;
  if (queue.assignedTo === "unassigned" && view === "unassigned") return true;
  return false;
}

export function SummaryCards({
  total,
  open,
  inProgress,
  resolved,
  assignedToMe,
  assignedToMyGroup,
  unassignedIncidents,
  createdByMe,
  status = "",
  view = "all",
  assignedTo = "",
  assignmentGroupId = "",
  createdBy = "",
  onSelectStatus,
  onSelectQueue,
  onShowAll,
}: {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  assignedToMe: number;
  assignedToMyGroup: number;
  unassignedIncidents: number;
  createdByMe: number;
  status?: string;
  view?: string;
  assignedTo?: string;
  assignmentGroupId?: string;
  createdBy?: string;
  onSelectStatus?: (status: string) => void;
  onSelectQueue?: (queue: Queue) => void;
  onShowAll?: () => void;
}) {
  const values: Record<string, number> = { total, open, inProgress, resolved, assignedToMe, assignedToMyGroup, unassignedIncidents, createdByMe };
  const currentQueue = { assignedTo, assignmentGroupId, createdBy };
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
      {cards.map((card) => {
        const selected = card.queue
          ? queueSelected(card.queue, currentQueue, view)
          : card.status
            ? sameFilter(status, card.status)
            : status === "" && (view === "all" || view === "") && !assignedTo && !assignmentGroupId && !createdBy;
        return (
          <MetricCard
            key={card.key}
            label={card.label}
            value={values[card.key]}
            tone={card.tone}
            icon={card.icon}
            filled={card.key === "createdByMe"}
            selected={selected}
            onClick={() => {
              if (card.queue) onSelectQueue?.(selected ? {} : card.queue);
              else if (card.status === "") onShowAll?.();
              else onSelectStatus?.(sameFilter(status, card.status ?? "") ? "" : (card.status ?? ""));
            }}
          />
        );
      })}
    </Box>
  );
}
