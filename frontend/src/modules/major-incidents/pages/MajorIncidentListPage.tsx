import { Box, Button, MenuItem, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { MetricCard, metricTones } from "../../../shared/components/MetricCard";
import { UserLookup } from "../../../shared/components/UserLookup";
import { api } from "../../../shared/services/api";
import { formatDateTime } from "../../../shared/utilities/format";
import type { MajorIncidentListItem, MajorSummary } from "../types";

const states = ["NEW", "DECLARED", "ACKNOWLEDGED", "INVESTIGATING", "MITIGATING", "MONITORING", "RESOLVED", "PENDING_PIR", "CLOSED", "CANCELLED"];

export function MajorIncidentListPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") ?? "all";
  const page = params.get("page") ?? "1";
  const pageSize = params.get("pageSize") ?? "25";
  const summary = useQuery({
    queryKey: ["major-summary"],
    queryFn: async () => (await api.get<{ data: MajorSummary }>("/major-incidents/summary")).data.data,
  });
  const list = useQuery({
    queryKey: ["major-incidents", params.toString()],
    queryFn: async () => (await api.get<{ data: MajorIncidentListItem[]; pagination: { page: number; pageSize: number; totalRecords: number; totalPages: number } }>("/major-incidents", { params: Object.fromEntries(params.entries()) })).data,
  });

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    setParams(next);
  }

  function selectCard(nextView: string, priority?: string) {
    const next = new URLSearchParams(params);
    const same = nextView === "pending_pir"
      ? params.get("state") === "PENDING_PIR"
      : (params.get("view") ?? "all") === nextView && (params.get("priority") ?? "") === (priority ?? "") && !params.get("state");
    if (same) {
      next.set("view", "all");
      next.delete("priority");
      next.delete("state");
    } else if (nextView === "pending_pir") {
      next.set("view", "all");
      next.delete("priority");
      next.set("state", "PENDING_PIR");
    } else {
      next.set("view", nextView);
      if (priority) next.set("priority", priority);
      else next.delete("priority");
      next.delete("state");
    }
    next.set("page", "1");
    setParams(next);
  }

  async function exportCsv() {
    const response = await api.get<string>("/major-incidents/export", { params: Object.fromEntries(params.entries()), responseType: "text" });
    const blob = new Blob([response.data], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "major-incidents.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const cards = summary.data?.cards;
  const rows = list.data?.data ?? [];
  const pagination = list.data?.pagination;
  const cardSelected = (nextView: string, priority = "") => view === nextView && (params.get("priority") ?? "") === priority;

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4">Major Incident Management</Typography>
          <Typography color="text.secondary">P1 and P2 incidents declare a major incident automatically.</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button component={RouterLink} to="/major-incidents/new" variant="contained">Declare major incident</Button>
          <Button component={RouterLink} to="/major-incidents/reports" variant="outlined">Reports</Button>
          <Button onClick={() => void list.refetch()}>Refresh</Button>
          <Button onClick={() => void exportCsv()}>Export CSV</Button>
          <Button onClick={() => setParams(new URLSearchParams({ view: "all", page: "1", pageSize }))}>Clear filters</Button>
        </Box>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 1.5 }}>
        <MetricCard label="Total" value={cards?.total ?? 0} tone={metricTones.indigo} selected={cardSelected("all")} onClick={() => selectCard("all")} />
        <MetricCard label="Active" value={cards?.active ?? 0} tone={metricTones.cyan} selected={cardSelected("active")} onClick={() => selectCard("active")} />
        <MetricCard label="P1" value={cards?.p1 ?? 0} tone={metricTones.rose} selected={cardSelected("all", "P1")} onClick={() => selectCard("all", "P1")} />
        <MetricCard label="P2" value={cards?.p2 ?? 0} tone={metricTones.amber} selected={cardSelected("all", "P2")} onClick={() => selectCard("all", "P2")} />
        <MetricCard label="Pending commander" value={cards?.pendingCommander ?? 0} tone={metricTones.violet} selected={cardSelected("pending_assignment")} onClick={() => selectCard("pending_assignment")} />
        <MetricCard label="Pending acknowledgement" value={cards?.pendingAck ?? 0} tone={metricTones.slate} selected={cardSelected("pending_ack")} onClick={() => selectCard("pending_ack")} />
        <MetricCard label="In progress" value={cards?.inProgress ?? 0} tone={metricTones.teal} selected={cardSelected("in_progress")} onClick={() => selectCard("in_progress")} />
        <MetricCard label="Resolved" value={cards?.resolved ?? 0} tone={metricTones.green} selected={cardSelected("resolved")} onClick={() => selectCard("resolved")} />
        <MetricCard label="Pending PIR" value={cards?.pendingPir ?? 0} tone={metricTones.amber} selected={params.get("state") === "PENDING_PIR"} onClick={() => selectCard("pending_pir")} />
        <MetricCard label="Closed" value={cards?.closed ?? 0} tone={metricTones.slate} selected={cardSelected("closed")} onClick={() => selectCard("closed")} />
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <TextField label="Global search" size="small" value={params.get("search") ?? ""} onChange={(event) => setFilter("search", event.target.value)} />
        <Typography color="text.secondary">{pagination ? `${pagination.totalRecords} matching records` : ""}</Typography>
      </Box>
      <Box sx={{ overflow: "auto", bgcolor: "background.paper", borderRadius: 2 }}>
        <Box component="table" sx={{ width: "max-content", minWidth: "100%", borderCollapse: "collapse", "& th, & td": { borderBottom: 1, borderColor: "divider", p: 0.75, textAlign: "left", fontSize: 13, whiteSpace: "nowrap" } }}>
          <thead>
            <tr>
              {["Number", "Short description", "Source", "Priority", "Severity", "Service", "CI", "Users", "Commander", "Group", "State", "Declared", "Acknowledged", "Resolved", "Created by", "Created", "Updated by", "Updated", "Actions"].map((heading) => <th key={heading}>{heading}</th>)}
            </tr>
            <tr>
              <th><TextField size="small" label="Number" value={params.get("majorIncidentNumber") ?? ""} onChange={(event) => setFilter("majorIncidentNumber", event.target.value)} /></th>
              <th><TextField size="small" label="Description" value={params.get("shortDescription") ?? ""} onChange={(event) => setFilter("shortDescription", event.target.value)} /></th>
              <th><TextField size="small" label="Source" value={params.get("sourceIncidentNumber") ?? ""} onChange={(event) => setFilter("sourceIncidentNumber", event.target.value)} /></th>
              <th><TextField select size="small" label="Priority" value={params.get("priority") ?? ""} onChange={(event) => setFilter("priority", event.target.value)} sx={{ minWidth: 90 }}><MenuItem value="">All</MenuItem><MenuItem value="P1">P1</MenuItem><MenuItem value="P2">P2</MenuItem><MenuItem value="P3">P3</MenuItem><MenuItem value="P4">P4</MenuItem></TextField></th>
              <th><TextField select size="small" label="Severity" value={params.get("severity") ?? ""} onChange={(event) => setFilter("severity", event.target.value)} sx={{ minWidth: 100 }}><MenuItem value="">All</MenuItem>{["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}</TextField></th>
              <th />
              <th />
              <th><TextField size="small" label="Min" type="number" value={params.get("impactedUsersMin") ?? ""} onChange={(event) => setFilter("impactedUsersMin", event.target.value)} sx={{ width: 80 }} /></th>
              <th><UserLookup label="Commander" value={params.get("incidentCommanderId") ?? ""} onChange={(id) => setFilter("incidentCommanderId", id)} /></th>
              <th />
              <th><TextField select size="small" label="State" value={params.get("state") ?? ""} onChange={(event) => setFilter("state", event.target.value)} sx={{ minWidth: 140 }}><MenuItem value="">All</MenuItem>{states.map((state) => <MenuItem key={state} value={state}>{state}</MenuItem>)}</TextField></th>
              <th><TextField size="small" type="date" label="From" value={params.get("declaredFrom")?.slice(0, 10) ?? ""} onChange={(event) => setFilter("declaredFrom", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")} slotProps={{ inputLabel: { shrink: true } }} /></th>
              <th><TextField size="small" type="date" label="From" value={params.get("acknowledgedFrom")?.slice(0, 10) ?? ""} onChange={(event) => setFilter("acknowledgedFrom", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")} slotProps={{ inputLabel: { shrink: true } }} /></th>
              <th><TextField size="small" type="date" label="From" value={params.get("resolvedFrom")?.slice(0, 10) ?? ""} onChange={(event) => setFilter("resolvedFrom", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")} slotProps={{ inputLabel: { shrink: true } }} /></th>
              <th><UserLookup label="Created by" value={params.get("createdById") ?? ""} onChange={(id) => setFilter("createdById", id)} /></th>
              <th><TextField size="small" type="date" label="From" value={params.get("createdFrom")?.slice(0, 10) ?? ""} onChange={(event) => setFilter("createdFrom", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")} slotProps={{ inputLabel: { shrink: true } }} /></th>
              <th><UserLookup label="Updated by" value={params.get("updatedById") ?? ""} onChange={(id) => setFilter("updatedById", id)} /></th>
              <th><TextField size="small" type="date" label="From" value={params.get("updatedFrom")?.slice(0, 10) ?? ""} onChange={(event) => setFilter("updatedFrom", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")} slotProps={{ inputLabel: { shrink: true } }} /></th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><Typography component={RouterLink} to={`/major-incidents/${row.id}`} color={row.priority === "P1" ? "error" : row.priority === "P2" ? "warning" : "primary"} sx={{ fontWeight: 700 }}>{row.majorIncidentNumber}</Typography></td>
                <td>{row.shortDescription}</td>
                <td>{row.sourceIncidentId ? <Typography component={RouterLink} to={`/incidents/${row.sourceIncidentId}`}>{row.sourceIncidentNumber}</Typography> : "—"}</td>
                <td>{row.priority}</td>
                <td>{row.severity}</td>
                <td>{row.businessService?.name ?? "—"}</td>
                <td>{row.configurationItem?.name ?? "—"}</td>
                <td>{row.impactedUsers}</td>
                <td>{row.incidentCommander?.name ?? "—"}</td>
                <td>{row.assignmentGroup?.name ?? "—"}</td>
                <td>{row.state}{row.reviewRequired ? " · review" : ""}</td>
                <td>{formatDateTime(row.declaredAt)}</td>
                <td>{formatDateTime(row.acknowledgedAt)}</td>
                <td>{formatDateTime(row.resolvedAt)}</td>
                <td>{row.createdBy?.name ?? "—"}</td>
                <td>{formatDateTime(row.createdAt)}</td>
                <td>{row.updatedBy?.name ?? "—"}</td>
                <td>{formatDateTime(row.updatedAt)}</td>
                <td>
                  <Button component={RouterLink} to={`/major-incidents/${row.id}`} size="small">View</Button>
                  <Button component={RouterLink} to={`/major-incidents/${row.id}/edit`} size="small">Edit</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
        <Button disabled={page === "1"} onClick={() => { const next = new URLSearchParams(params); next.set("page", String(Number(page) - 1)); setParams(next); }}>Previous</Button>
        <Typography>Page {pagination?.page ?? page} of {pagination?.totalPages ?? 0}</Typography>
        <Button disabled={!pagination || Number(page) >= pagination.totalPages} onClick={() => { const next = new URLSearchParams(params); next.set("page", String(Number(page) + 1)); setParams(next); }}>Next</Button>
        <TextField select size="small" label="Page size" value={pageSize} onChange={(event) => setFilter("pageSize", event.target.value)}>
          {["10", "25", "50", "100"].map((size) => <MenuItem key={size} value={size}>{size}</MenuItem>)}
        </TextField>
        <Button onClick={() => setFilter("sortBy", "priority")}>Sort by priority</Button>
      </Box>
    </Box>
  );
}
