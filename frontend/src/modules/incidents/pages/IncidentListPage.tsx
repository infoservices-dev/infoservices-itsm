import PieChartOutlinedIcon from "@mui/icons-material/PieChartOutlined";
import { Alert, Box, Button, LinearProgress, Paper, TablePagination, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { SortingState } from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../../../shared/services/api";
import { IncidentDashboardDialog } from "../components/IncidentDashboardDialog";
import { IncidentFilters, incidentFilterKeys } from "../components/IncidentFilters";
import { SummaryCards } from "../components/SummaryCards";
import { IncidentTable } from "../components/IncidentTable";
import type { IncidentListItem, PageResult } from "../types";

function readDraft(params: URLSearchParams): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of incidentFilterKeys) {
    const value = params.get(key);
    if (value) values[key] = value;
  }
  return values;
}

export function IncidentListPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const view = params.get("view") ?? "all";
  const [draft, setDraft] = useState<Record<string, string>>(() => readDraft(params));
  const [dashboardOpen, setDashboardOpen] = useState(false);
  useEffect(() => {
    setDraft(readDraft(params));
  }, [params]);

  const applied = useMemo(() => {
    const values: Record<string, string> = {};
    params.forEach((value, key) => {
      if (!["page", "pageSize", "sortBy", "sortOrder", "view"].includes(key)) values[key] = value;
    });
    return values;
  }, [params]);

  const queryParams = {
    ...applied,
    view,
    page: Number(params.get("page") ?? 1),
    pageSize: Number(params.get("pageSize") ?? 25),
    sortBy: params.get("sortBy") ?? "createdAt",
    sortOrder: params.get("sortOrder") ?? "desc",
  };
  const list = useQuery({
    queryKey: ["incidents", queryParams],
    queryFn: async () => (await api.get<PageResult<IncidentListItem>>("/incidents", { params: queryParams })).data,
  });
  const summary = useQuery({
    queryKey: ["incident-summary", view],
    queryFn: async () => (await api.get<{ data: { total: number; open: number; inProgress: number; resolved: number; assignedToMe: number; assignedToMyGroup: number; unassignedIncidents: number; createdByMe: number } }>("/incidents/summary", { params: { view } })).data.data,
  });

  function updateParam(key: string, value: string) {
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
    for (const key of incidentFilterKeys) {
      const value = draft[key]?.trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  function clearFilters() {
    setDraft({});
    const next = new URLSearchParams();
    if (view !== "all") next.set("view", view);
    const pageSize = params.get("pageSize");
    if (pageSize) next.set("pageSize", pageSize);
    setParams(next);
  }

  const sorting: SortingState = [{ id: queryParams.sortBy, desc: queryParams.sortOrder !== "asc" }];
  const assignedTo = params.get("assignedTo") ?? "";
  const assignmentGroupId = params.get("assignmentGroupId") ?? "";
  const createdBy = params.get("createdBy") ?? "";
  const queueTitle = assignedTo === "me"
    ? "Assigned to me"
    : assignmentGroupId === "mine"
      ? "Assigned to my group"
      : assignedTo === "unassigned"
        ? "Unassigned incidents"
        : createdBy === "me"
          ? "Created by me"
          : "";
  const titles: Record<string, string> = {
    all: "All incidents",
    mine: "Assigned to me",
    unassigned: "Unassigned incidents",
    group: "Assigned to my group",
    "group-unassigned": "My group unassigned",
  };

  function showAll() {
    const next = new URLSearchParams(params);
    next.delete("view");
    next.delete("status");
    for (const key of ["assignedTo", "assignmentGroupId", "createdBy"]) next.delete(key);
    next.set("page", "1");
    setParams(next);
  }

  function selectQueue(queue: { assignedTo?: string; assignmentGroupId?: string; createdBy?: string }) {
    const next = new URLSearchParams(params);
    next.delete("view");
    for (const key of ["assignedTo", "assignmentGroupId", "createdBy"] as const) {
      const value = queue[key];
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.set("page", "1");
    setParams(next);
  }

  async function exportCsv() {
    const response = await api.get("/incidents/export", { params: queryParams, responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "incidents.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4">Incident Management</Typography>
          <Typography color="text.secondary">Create, monitor, assign and resolve IT service incidents.</Typography>
          <Typography variant="body2" color="text.secondary">{queueTitle || titles[view] || "All incidents"}</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", flexWrap: "wrap" }}>
          <Button variant="contained" color="secondary" startIcon={<PieChartOutlinedIcon />} onClick={() => setDashboardOpen(true)}>Dashboard</Button>
          <Button variant="contained" onClick={() => navigate("/incidents/new")}>Add Incident</Button>
          <Button variant="outlined" onClick={() => void exportCsv()}>Export to CSV</Button>
          <Button variant="outlined" onClick={() => { void list.refetch(); void summary.refetch(); }}>Refresh</Button>
        </Box>
      </Box>
      {summary.data && (
        <SummaryCards
          {...summary.data}
          status={params.get("status") ?? ""}
          view={view}
          assignedTo={assignedTo}
          assignmentGroupId={assignmentGroupId}
          createdBy={createdBy}
          onSelectStatus={(status) => {
            setDraft((current) => ({ ...current, status }));
            updateParam("status", status);
          }}
          onSelectQueue={selectQueue}
          onShowAll={showAll}
        />
      )}
      <IncidentFilters
        draft={draft}
        onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
        onApply={applyFilters}
        onClear={clearFilters}
      />
      <IncidentDashboardDialog
        open={dashboardOpen}
        status={params.get("status") ?? ""}
        priority={params.get("priority") ?? ""}
        assignmentGroupId={params.get("assignmentGroupId") ?? ""}
        onSelect={(key, value) => updateParam(key, (params.get(key) ?? "") === value ? "" : value)}
        onClose={() => setDashboardOpen(false)}
      />
      <Paper sx={{ overflow: "hidden" }}>
        {(list.isLoading || list.isFetching) && <LinearProgress />}
        {list.isError && <Alert severity="error" action={<Button onClick={() => void list.refetch()}>Retry</Button>}>{errorMessage(list.error)}</Alert>}
        {!list.isLoading && !list.isError && list.data?.data.length === 0 && (
          <Box sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="h6">No incidents match these filters</Typography>
            <Typography color="text.secondary">Adjust the filters or create a new incident.</Typography>
          </Box>
        )}
        {list.data && list.data.data.length > 0 && (
          <IncidentTable
            rows={list.data.data}
            sorting={sorting}
            onSort={(id) => {
              const map: Record<string, string> = { description: "shortDescription" };
              const sortBy = map[id] ?? id;
              const nextOrder = queryParams.sortBy === sortBy && queryParams.sortOrder === "asc" ? "desc" : "asc";
              const next = new URLSearchParams(params);
              next.set("sortBy", sortBy);
              next.set("sortOrder", nextOrder);
              setParams(next);
            }}
          />
        )}
        <TablePagination
          component="div"
          count={list.data?.pagination.totalRecords ?? 0}
          page={Math.max((list.data?.pagination.page ?? 1) - 1, 0)}
          onPageChange={(_event, page) => updateParam("page", String(page + 1))}
          rowsPerPage={Number(params.get("pageSize") ?? 25)}
          onRowsPerPageChange={(event) => updateParam("pageSize", event.target.value)}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Paper>
    </Box>
  );
}
