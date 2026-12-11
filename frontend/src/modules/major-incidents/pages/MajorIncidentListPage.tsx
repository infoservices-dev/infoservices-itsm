import AutorenewIcon from "@mui/icons-material/Autorenew";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import MarkEmailUnreadOutlinedIcon from "@mui/icons-material/MarkEmailUnreadOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import PriorityHighOutlinedIcon from "@mui/icons-material/PriorityHighOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { Box, Button, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { MetricCard, metricTones, type MetricTone } from "../../../shared/components/MetricCard";
import { api } from "../../../shared/services/api";
import { formatDateTime } from "../../../shared/utilities/format";
import { label, priorityLabels } from "../../../shared/utilities/labels";
import { MajorIncidentFilters, majorFilterKeys } from "../components/MajorIncidentFilters";
import type { MajorIncidentListItem, MajorSummary } from "../types";

function readDraft(params: URLSearchParams): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of majorFilterKeys) {
    const value = params.get(key);
    if (value) values[key] = value.slice(0, key.endsWith("From") ? 10 : undefined);
  }
  return values;
}

export function MajorIncidentListPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") ?? "all";
  const [draft, setDraft] = useState<Record<string, string>>(() => readDraft(params));
  useEffect(() => {
    setDraft(readDraft(params));
  }, [params]);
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
    if (key !== "page") next.set("page", "1");
    setParams(next);
  }

  function applyFilters() {
    const next = new URLSearchParams();
    if (view !== "all") next.set("view", view);
    const pageSize = params.get("pageSize");
    if (pageSize) next.set("pageSize", pageSize);
    const sortBy = params.get("sortBy");
    const sortOrder = params.get("sortOrder");
    if (sortBy) next.set("sortBy", sortBy);
    if (sortOrder) next.set("sortOrder", sortOrder);
    next.set("page", "1");
    for (const key of majorFilterKeys) {
      const value = draft[key]?.trim();
      if (!value) continue;
      next.set(key, key.endsWith("From") ? `${value.slice(0, 10)}T00:00:00.000Z` : value);
    }
    setParams(next);
  }

  function clearFilters() {
    setDraft({});
    const next = new URLSearchParams();
    next.set("view", "all");
    next.set("page", "1");
    const pageSize = params.get("pageSize");
    if (pageSize) next.set("pageSize", pageSize);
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
          <Typography color="text.secondary">P1 - VERY HIGH and P2 - HIGH incidents declare a major incident automatically.</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button component={RouterLink} to="/major-incidents/new" variant="contained">Declare major incident</Button>
          <Button component={RouterLink} to="/major-incidents/reports" variant="outlined">Reports</Button>
          <Button variant="outlined" onClick={() => void list.refetch()}>Refresh</Button>
          <Button variant="outlined" onClick={() => void exportCsv()}>Export CSV</Button>
        </Box>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 2 }}>
        {([
          ["Total", cards?.total ?? 0, metricTones.indigo, <ConfirmationNumberOutlinedIcon fontSize="small" />, cardSelected("all"), () => selectCard("all")],
          ["Active", cards?.active ?? 0, metricTones.cyan, <BoltOutlinedIcon fontSize="small" />, cardSelected("active"), () => selectCard("active")],
          ["P1 - VERY HIGH", cards?.p1 ?? 0, metricTones.rose, <PriorityHighOutlinedIcon fontSize="small" />, cardSelected("all", "P1"), () => selectCard("all", "P1")],
          ["P2 - HIGH", cards?.p2 ?? 0, metricTones.amber, <WarningAmberOutlinedIcon fontSize="small" />, cardSelected("all", "P2"), () => selectCard("all", "P2")],
          ["Pending commander", cards?.pendingCommander ?? 0, metricTones.violet, <PersonOutlinedIcon fontSize="small" />, cardSelected("pending_assignment"), () => selectCard("pending_assignment")],
          ["Pending acknowledgement", cards?.pendingAck ?? 0, metricTones.slate, <MarkEmailUnreadOutlinedIcon fontSize="small" />, cardSelected("pending_ack"), () => selectCard("pending_ack")],
          ["In progress", cards?.inProgress ?? 0, metricTones.teal, <AutorenewIcon fontSize="small" />, cardSelected("in_progress"), () => selectCard("in_progress")],
          ["Resolved", cards?.resolved ?? 0, metricTones.green, <CheckCircleOutlinedIcon fontSize="small" />, cardSelected("resolved"), () => selectCard("resolved")],
          ["Pending PIR", cards?.pendingPir ?? 0, metricTones.amber, <FactCheckOutlinedIcon fontSize="small" />, params.get("state") === "PENDING_PIR", () => selectCard("pending_pir")],
          ["Closed", cards?.closed ?? 0, metricTones.slate, <LockOutlinedIcon fontSize="small" />, cardSelected("closed"), () => selectCard("closed")],
        ] as Array<[string, number, MetricTone, ReactNode, boolean, () => void]>).map(([label, value, tone, icon, selected, onClick]) => (
          <MetricCard key={label} label={label} value={value} tone={tone} icon={icon} selected={selected} onClick={onClick} />
        ))}
      </Box>
      <MajorIncidentFilters
        draft={draft}
        onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
        onApply={applyFilters}
        onClear={clearFilters}
      />
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Typography color="text.secondary">{pagination ? `${pagination.totalRecords} matching records` : ""}</Typography>
      </Box>
      <Paper sx={{ overflow: "auto", bgcolor: "#fff", backgroundImage: "none", border: "1px solid #e6ebf2", boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)" }}>
        <Box component="table" sx={{ width: "max-content", minWidth: "100%", borderCollapse: "collapse", "& th, & td": { borderBottom: 1, borderColor: "divider", p: 0.75, textAlign: "left", fontSize: 13, whiteSpace: "nowrap" } }}>
          <thead>
            <tr>
              {["Number", "Short description", "Source", "Priority", "Severity", "Service", "CI", "Users", "Commander", "Group", "State", "Declared", "Acknowledged", "Resolved", "Created by", "Created", "Updated by", "Updated", "Actions"].map((heading) => <th key={heading}>{heading}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><Typography component={RouterLink} to={`/major-incidents/${row.id}`} color={row.priority === "P1" ? "error" : row.priority === "P2" ? "warning" : "primary"} sx={{ fontWeight: 700 }}>{row.majorIncidentNumber}</Typography></td>
                <td>{row.shortDescription}</td>
                <td>{row.sourceIncidentId ? <Typography component={RouterLink} to={`/incidents/${row.sourceIncidentId}`}>{row.sourceIncidentNumber}</Typography> : "—"}</td>
                <td>{label(priorityLabels, row.priority)}</td>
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
      </Paper>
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
