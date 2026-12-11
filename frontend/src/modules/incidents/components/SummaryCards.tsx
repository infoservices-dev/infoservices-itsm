import AutorenewIcon from "@mui/icons-material/Autorenew";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import { Box } from "@mui/material";
import type { ReactNode } from "react";
import { MetricCard, metricTones } from "../../../shared/components/MetricCard";

const OPEN = "NEW,ASSIGNED,IN_PROGRESS,ON_HOLD";

const cards: Array<{ key: "total" | "open" | "inProgress" | "resolved"; label: string; tone: (typeof metricTones)[keyof typeof metricTones]; status: string; icon: ReactNode }> = [
  { key: "total", label: "Total Incidents", tone: metricTones.indigo, status: "", icon: <ConfirmationNumberOutlinedIcon fontSize="small" /> },
  { key: "open", label: "Open Incidents", tone: metricTones.amber, status: OPEN, icon: <InboxOutlinedIcon fontSize="small" /> },
  { key: "inProgress", label: "In Progress", tone: metricTones.cyan, status: "IN_PROGRESS", icon: <AutorenewIcon fontSize="small" /> },
  { key: "resolved", label: "Resolved", tone: metricTones.green, status: "RESOLVED", icon: <CheckCircleOutlinedIcon fontSize="small" /> },
];

function sameFilter(current: string, expected: string): boolean {
  const normalize = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean).sort().join(",");
  return normalize(current) === normalize(expected);
}

export function SummaryCards({
  total,
  open,
  inProgress,
  resolved,
  status = "",
  onSelect,
}: {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  status?: string;
  onSelect?: (status: string) => void;
}) {
  const values = { total, open, inProgress, resolved };
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 2 }}>
      {cards.map((card) => (
        <MetricCard
          key={card.key}
          label={card.label}
          value={values[card.key]}
          tone={card.tone}
          icon={card.icon}
          selected={card.status ? sameFilter(status, card.status) : status === ""}
          onClick={() => onSelect?.(card.status && sameFilter(status, card.status) ? "" : card.status)}
        />
      ))}
    </Box>
  );
}
