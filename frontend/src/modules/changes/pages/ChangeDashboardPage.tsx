import { Alert, Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { BarChart, monthBounds, monthLabel } from "../../../shared/components/BarChart";
import { api, errorMessage } from "../../../shared/services/api";

function changes(params: Record<string, string>) {
  return `/changes?${new URLSearchParams({ view: "all", page: "1", ...params })}`;
}

interface Summary {
  byStatus: Array<{ state: string; count: number }>;
  byType: Array<{ type: string; count: number }>;
  byRisk: Array<{ risk: string | null; count: number }>;
  byAssignmentGroup: Array<{ groupId: string | null; groupName: string; count: number }>;
  byMonth: Array<{ month: string; count: number }>;
  successVsFailed: { success: number; partial: number; failed: number };
}

export function ChangeDashboardPage() {
  const summary = useQuery({
    queryKey: ["change-summary"],
    queryFn: async () => (await api.get<{ data: Summary }>("/changes/summary")).data.data,
  });
  if (summary.isError) return <Alert severity="error">{errorMessage(summary.error)}</Alert>;
  const data = summary.data;
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box>
        <Typography variant="h4">Change dashboard</Typography>
        <Typography color="text.secondary">Change volume from the current records.</Typography>
      </Box>
      {data && (
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr 1fr" }, gap: 1 }}>
          <BarChart title="By status" rows={data.byStatus.map((row) => ({ label: row.state, count: row.count, to: changes({ state: row.state }) }))} />
          <BarChart title="By type" rows={data.byType.map((row) => ({ label: row.type, count: row.count, to: changes({ type: row.type }) }))} />
          <BarChart title="By risk" rows={data.byRisk.map((row) => ({ label: row.risk ?? "Unset", count: row.count, to: changes({ riskLevel: row.risk ?? "UNSET" }) }))} />
          <BarChart title="By group" rows={data.byAssignmentGroup.map((row) => ({ label: row.groupName, count: row.count, to: changes({ assignmentGroupId: row.groupId ?? "unassigned" }) }))} />
          <BarChart title="By month" rows={data.byMonth.map((row) => { const bounds = monthBounds(row.month); return { label: monthLabel(row.month), count: row.count, to: changes({ createdFrom: bounds.from, createdTo: bounds.to }) }; })} />
          <BarChart title="Success vs failed" rows={[
            { label: "Success", count: data.successVsFailed.success, to: changes({ implementationOutcome: "SUCCESS" }) },
            { label: "Partial", count: data.successVsFailed.partial, to: changes({ implementationOutcome: "PARTIAL" }) },
            { label: "Failed", count: data.successVsFailed.failed, to: changes({ implementationOutcome: "FAILURE" }) },
          ]} />
        </Box>
      )}
    </Box>
  );
}
