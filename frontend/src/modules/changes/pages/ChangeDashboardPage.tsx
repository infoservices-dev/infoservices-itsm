import { Alert, Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { BarChart } from "../../../shared/components/BarChart";
import { api, errorMessage } from "../../../shared/services/api";
import { changeStates, pretty, priorities } from "../options";

function changes(params: Record<string, string>) {
  return `/changes?${new URLSearchParams({ view: "all", page: "1", ...params })}`;
}

interface Summary {
  byStatus: Array<{ state: string; count: number }>;
  byPriority: Array<{ priority: string | null; count: number }>;
  byAssignmentGroup: Array<{ groupId: string | null; groupName: string; count: number }>;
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
          <BarChart title="By status" rows={changeStates.map((state) => ({ label: pretty(state), count: data.byStatus.find((row) => row.state === state)?.count ?? 0, to: changes({ state }) })).filter((row) => row.count > 0)} />
          <BarChart title="By priority" rows={priorities.map((priority) => ({ label: pretty(priority), count: data.byPriority.find((row) => row.priority === priority)?.count ?? 0, to: changes({ priority }) })).filter((row) => row.count > 0)} />
          <BarChart title="By group" rows={data.byAssignmentGroup.map((row) => ({ label: row.groupName, count: row.count, to: changes({ assignmentGroupId: row.groupId ?? "unassigned" }) }))} />
        </Box>
      )}
    </Box>
  );
}
