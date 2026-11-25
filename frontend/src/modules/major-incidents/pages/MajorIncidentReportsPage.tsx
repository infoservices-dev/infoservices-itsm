import { Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../shared/services/api";
import { Bars } from "../Bars";
import type { MajorSummary } from "../types";

interface Report extends MajorSummary {
  averageAcknowledgementMinutes: number;
  averageInvestigationStartMinutes: number;
  meanTimeToRestoreMinutes: number;
  recurrence: Array<{ service: string | null; count: number }>;
  rootCauses: Array<{ cause: string | null; count: number }>;
  associatedChanges: Array<{ number: string; major_incident_number: string }>;
  correctiveActions: Array<{ status: string; count: number }>;
  slaCompliance: { met: number; breached: number; percent: number };
}

function minutes(value: number) {
  if (!value) return "—";
  if (value < 1) return "< 1 min";
  return `${Math.round(value)} min`;
}

export function MajorIncidentReportsPage() {
  const report = useQuery({
    queryKey: ["major-reports"],
    queryFn: async () => (await api.get<{ data: Report }>("/major-incidents/reports")).data.data,
  });
  const data = report.data;
  if (!data) return <Typography>{report.isLoading ? "Loading reports…" : "Reports are unavailable."}</Typography>;
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h4">Major incident reports</Typography>
      <Typography>Acknowledgement {minutes(data.averageAcknowledgementMinutes)} · Investigation start {minutes(data.averageInvestigationStartMinutes)} · Restore {minutes(data.meanTimeToRestoreMinutes)} · SLA compliance {data.slaCompliance.percent}% ({data.slaCompliance.met} met, {data.slaCompliance.breached} breached)</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr" }, gap: 1.5 }}>
        <Bars title="By priority" rows={data.byPriority} />
        <Bars title="By business service" rows={data.byService} />
        <Bars title="By category" rows={data.byCategory} />
        <Bars title="By assignment group" rows={data.byGroup} />
        <Bars title="By month" rows={data.byMonth.map((row) => ({ label: row.month, count: row.count }))} />
        <Bars title="Corrective actions" rows={data.correctiveActions.map((row) => ({ label: row.status, count: row.count }))} />
        <Bars title="Recurrence" rows={data.recurrence.map((row) => ({ label: row.service ?? "Unassigned", count: row.count }))} />
        <Bars title="Root cause" rows={data.rootCauses.map((row) => ({ label: row.cause ?? "Unspecified", count: row.count }))} />
      </Box>
      <Box>
        <Typography variant="h6">Changes associated with major incidents</Typography>
        {data.associatedChanges.map((row) => <Typography key={`${row.number}-${row.major_incident_number}`}>{row.major_incident_number} · {row.number}</Typography>)}
        {data.associatedChanges.length === 0 && <Typography color="text.secondary">No related changes recorded.</Typography>}
      </Box>
    </Box>
  );
}
