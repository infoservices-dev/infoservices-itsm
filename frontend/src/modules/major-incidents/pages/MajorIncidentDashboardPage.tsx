import { Alert, Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { BarChart, monthBounds, monthLabel } from "../../../shared/components/BarChart";
import { api, errorMessage } from "../../../shared/services/api";
import type { MajorSummary } from "../types";

function majors(params: Record<string, string>) {
  return `/major-incidents?${new URLSearchParams({ view: "all", page: "1", ...params })}`;
}

function recordId(id: string | null) {
  return id ?? "unassigned";
}

export function MajorIncidentDashboardPage() {
  const summary = useQuery({
    queryKey: ["major-summary"],
    queryFn: async () => (await api.get<{ data: MajorSummary }>("/major-incidents/summary")).data.data,
  });
  if (summary.isError) return <Alert severity="error">{errorMessage(summary.error)}</Alert>;
  const data = summary.data;
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box>
        <Typography variant="h4">Major incident dashboard</Typography>
        <Typography color="text.secondary">Major incident volume from the current records.</Typography>
      </Box>
      {data && (
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr 1fr" }, gap: 1 }}>
          <BarChart title="By state" rows={data.byState.map((row) => ({ label: row.label.replaceAll("_", " "), count: row.count, to: majors({ state: row.label }) }))} />
          <BarChart title="By priority" rows={data.byPriority.map((row) => ({ ...row, to: majors({ priority: row.label }) }))} />
          <BarChart title="By service" rows={data.byService.map((row) => ({ label: row.label, count: row.count, to: majors({ businessServiceId: recordId(row.id) }) }))} />
          <BarChart title="By group" rows={data.byGroup.map((row) => ({ label: row.label, count: row.count, to: majors({ assignmentGroupId: recordId(row.id) }) }))} />
          <BarChart title="By category" rows={data.byCategory.map((row) => ({ label: row.label, count: row.count, to: majors({ categoryId: recordId(row.id) }) }))} />
          <BarChart title="By month" rows={data.byMonth.map((row) => { const bounds = monthBounds(row.month); return { label: monthLabel(row.month), count: row.count, to: majors({ declaredFrom: `${bounds.from}T00:00:00.000Z`, declaredTo: `${bounds.to}T23:59:59.999Z` }) }; })} />
        </Box>
      )}
    </Box>
  );
}
