import { Alert, Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { BarChart, monthBounds, monthLabel } from "../../../shared/components/BarChart";
import { api, errorMessage } from "../../../shared/services/api";
import { label, priorityLabels, severityLabels, statusLabels } from "../../../shared/utilities/labels";

interface Summary {
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  byAssignmentGroup: Array<{ id: string | null; name: string; count: number }>;
  byCategory: Array<{ id: string | null; name: string; count: number }>;
  byMonth: Array<{ month: string; count: number }>;
}

const statusOrder = ["NEW", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED", "CANCELLED"];
const priorityOrder = ["P1", "P2", "P3", "P4", "P5"];
const severityOrder = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

function byOrder(order: string[]) {
  return (left: string, right: string) => order.indexOf(left) - order.indexOf(right);
}

function incidents(params: Record<string, string>) {
  return `/incidents?${new URLSearchParams({ view: "all", page: "1", ...params })}`;
}

export function IncidentDashboardPage() {
  const summary = useQuery({
    queryKey: ["incident-dashboard"],
    queryFn: async () => (await api.get<{ data: Summary }>("/incidents/summary")).data.data,
  });
  if (summary.isError) return <Alert severity="error">{errorMessage(summary.error)}</Alert>;
  const data = summary.data;
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box>
        <Typography variant="h4">Incident dashboard</Typography>
        <Typography color="text.secondary">Incident volume from the current records.</Typography>
      </Box>
      {data && (
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr 1fr" }, gap: 1 }}>
          <BarChart title="By status" rows={[...data.byStatus].sort((left, right) => byOrder(statusOrder)(left.status, right.status)).map((row) => ({ label: label(statusLabels, row.status), count: row.count, to: incidents({ status: row.status }) }))} />
          <BarChart title="By priority" rows={[...data.byPriority].sort((left, right) => byOrder(priorityOrder)(left.priority, right.priority)).map((row) => ({ label: label(priorityLabels, row.priority), count: row.count, to: incidents({ priority: row.priority }) }))} />
          <BarChart title="By severity" rows={[...data.bySeverity].sort((left, right) => byOrder(severityOrder)(left.severity, right.severity)).map((row) => ({ label: label(severityLabels, row.severity), count: row.count, to: incidents({ severity: row.severity }) }))} />
          <BarChart title="By group" rows={data.byAssignmentGroup.map((row) => ({ label: row.name, count: row.count, to: incidents({ assignmentGroupId: row.id ?? "unassigned" }) }))} />
          <BarChart title="By category" rows={data.byCategory.map((row) => ({ label: row.name, count: row.count, to: incidents({ categoryId: row.id ?? "unassigned" }) }))} />
          <BarChart title="By month" rows={data.byMonth.map((row) => { const bounds = monthBounds(row.month); return { label: monthLabel(row.month), count: row.count, to: incidents({ createdOnFrom: bounds.from, createdOnTo: bounds.to }) }; })} />
        </Box>
      )}
    </Box>
  );
}
