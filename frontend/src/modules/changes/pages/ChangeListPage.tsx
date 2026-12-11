import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import PieChartOutlinedIcon from "@mui/icons-material/PieChartOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ChangeCircleOutlinedIcon from "@mui/icons-material/ChangeCircleOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PendingOutlinedIcon from "@mui/icons-material/PendingOutlined";
import { Alert, Box, Button, LinearProgress, Paper, TablePagination, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { MetricCard, metricTones, type MetricTone } from "../../../shared/components/MetricCard";
import { api, errorMessage } from "../../../shared/services/api";
import { formatDateTime } from "../../../shared/utilities/format";
import { ChangeDashboardDialog } from "../components/ChangeDashboardDialog";
import { ChangeFilters, changeFilterKeys } from "../components/ChangeFilters";

interface Person { id: string; name: string }
interface ChangeRow {
  id: string;
  number: string;
  shortDescription: string;
  type: string;
  category: { id: string; name: string } | null;
  riskLevel: string | null;
  businessImpact: string | null;
  priority: string | null;
  requestedBy: Person | null;
  assignedTo: Person | null;
  assignmentGroup: { id: string; name: string } | null;
  approvalStatus: string;
  state: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  createdBy: Person | null;
  createdAt: string;
  updatedBy: Person | null;
  updatedAt: string;
}
interface PageResult { data: ChangeRow[]; pagination: { page: number; pageSize: number; totalRecords: number; totalPages: number } }
interface Summary {
  cards: Record<string, number>;
  byStatus: Array<{ state: string; count: number }>;
  byType: Array<{ type: string; count: number }>;
  byPriority: Array<{ priority: string | null; count: number }>;
  byRisk: Array<{ risk: string | null; count: number }>;
  byAssignmentGroup: Array<{ groupName: string; count: number }>;
  byMonth: Array<{ month: string; count: number }>;
  successVsFailed: { success: number; partial: number; failed: number };
  recent: ChangeRow[];
  upcoming: ChangeRow[];
}

const sortFields: Record<string, string> = {
  number: "number",
  shortDescription: "shortDescription",
  type: "type",
  category: "category",
  riskLevel: "riskLevel",
  businessImpact: "businessImpact",
  priority: "priority",
  requestedBy: "requestedBy",
  assignedTo: "assignedTo",
  assignmentGroup: "assignmentGroup",
  approvalStatus: "approvalStatus",
  state: "state",
  plannedStart: "plannedStart",
  plannedEnd: "plannedEnd",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
};

const titles: Record<string, string> = {
  all: "All Changes",
  mine: "My Changes",
  pending_approvals: "Pending Approvals",
  scheduled: "Scheduled Changes",
  emergency: "Emergency Changes",
  closed: "Closed Changes",
};

function readDraft(params: URLSearchParams): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of changeFilterKeys) {
    if (key === "plannedStart" || key === "plannedEnd") continue;
    const value = params.get(key);
    if (value) values[key] = value;
  }
  const plannedStart = params.get("plannedStartFrom");
  const plannedEnd = params.get("plannedEndFrom");
  if (plannedStart) values.plannedStart = plannedStart.slice(0, 10);
  if (plannedEnd) values.plannedEnd = plannedEnd.slice(0, 10);
  return values;
}

export function ChangeListPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const view = params.get("view") ?? "all";
  const [draft, setDraft] = useState<Record<string, string>>(() => readDraft(params));
  const [dashboardOpen, setDashboardOpen] = useState(false);
  useEffect(() => {
    setDraft(readDraft(params));
  }, [params]);
  const queryParams = Object.fromEntries(params.entries());
  const list = useQuery({
    queryKey: ["changes", queryParams],
    queryFn: async () => (await api.get<PageResult>("/changes", { params: { ...queryParams, view, page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 25 } })).data,
  });
  const summary = useQuery({
    queryKey: ["change-summary"],
    queryFn: async () => (await api.get<{ data: Summary }>("/changes/summary")).data.data,
  });
  const categories = useQuery({
    queryKey: ["change-categories"],
    queryFn: async () => (await api.get<{ data: Array<{ id: string; name: string; parentId?: string | null }> }>("/change-categories")).data.data,
  });
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: async () => (await api.get<{ data: Array<{ id: string; name: string }> }>("/assignment-groups")).data.data,
  });

  function applyChartFilter(key: "state" | "priority" | "assignmentGroupId", value: string) {
    const next = new URLSearchParams(params);
    if ((next.get(key) ?? "") === value) next.delete(key);
    else next.set(key, value);
    next.delete("view");
    next.set("page", "1");
    setParams(next);
  }

  function selectView(nextView: string) {
    const next = new URLSearchParams(params);
    if (view === nextView) next.delete("view");
    else next.set("view", nextView);
    next.delete("state");
    next.delete("type");
    next.delete("priority");
    next.set("page", "1");
    setParams(next);
  }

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
    for (const key of changeFilterKeys) {
      if (key === "plannedStart" || key === "plannedEnd") continue;
      const value = draft[key]?.trim();
      if (value) next.set(key, value);
    }
    const plannedStart = draft.plannedStart?.trim();
    const plannedEnd = draft.plannedEnd?.trim();
    if (plannedStart) {
      next.set("plannedStartFrom", plannedStart);
      next.set("plannedStartTo", plannedStart);
    }
    if (plannedEnd) {
      next.set("plannedEndFrom", plannedEnd);
      next.set("plannedEndTo", plannedEnd);
    }
    setParams(next);
  }

  function clearFilters() {
    setDraft({});
    const next = new URLSearchParams();
    if (view !== "all") next.set("view", view);
    const pageSize = params.get("pageSize");
    if (pageSize) next.set("pageSize", pageSize);
    next.set("page", "1");
    setParams(next);
  }

  function toggleSort(field: string) {
    const next = new URLSearchParams(params);
    const current = next.get("sortBy");
    if (current !== field) {
      next.set("sortBy", field);
      next.set("sortOrder", "asc");
    } else if (next.get("sortOrder") === "asc") {
      next.set("sortOrder", "desc");
    } else {
      next.delete("sortBy");
      next.delete("sortOrder");
    }
    next.set("page", "1");
    setParams(next);
  }

  const columns = useMemo<ColumnDef<ChangeRow>[]>(() => [
    { accessorKey: "number", header: "Change Number", cell: ({ row }) => (
      <RouterLink to={`/changes/${row.original.id}`} onClick={(event) => event.stopPropagation()}>{row.original.number}</RouterLink>
    ) },
    { accessorKey: "shortDescription", header: "Short Description" },
    { accessorKey: "type", header: "Change Type" },
    { id: "category", header: "Category", accessorFn: (row) => row.category?.name ?? "" },
    { accessorKey: "riskLevel", header: "Risk" },
    { accessorKey: "businessImpact", header: "Impact" },
    { accessorKey: "priority", header: "Priority" },
    { id: "requestedBy", header: "Requested By", accessorFn: (row) => row.requestedBy?.name ?? "" },
    { id: "assignedTo", header: "Assigned To", accessorFn: (row) => row.assignedTo?.name ?? "" },
    { id: "assignmentGroup", header: "Assignment Group", accessorFn: (row) => row.assignmentGroup?.name ?? "" },
    { accessorKey: "approvalStatus", header: "Approval Status" },
    { accessorKey: "state", header: "State" },
    { id: "plannedStart", header: "Planned Start", accessorFn: (row) => formatDateTime(row.plannedStart) },
    { id: "plannedEnd", header: "Planned End", accessorFn: (row) => formatDateTime(row.plannedEnd) },
    { id: "createdBy", header: "Created By", accessorFn: (row) => row.createdBy?.name ?? "" },
    { id: "createdAt", header: "Created On", accessorFn: (row) => formatDateTime(row.createdAt) },
    { id: "updatedBy", header: "Updated By", accessorFn: (row) => row.updatedBy?.name ?? "" },
    { id: "updatedAt", header: "Updated On", accessorFn: (row) => formatDateTime(row.updatedAt) },
    { id: "actions", header: "Actions", cell: ({ row }) => (
      <Box sx={{ display: "flex", gap: 0.5 }}>
        <Button size="small" onClick={(event) => { event.stopPropagation(); navigate(`/changes/${row.original.id}`); }}>View</Button>
        <Button size="small" onClick={(event) => { event.stopPropagation(); navigate(`/changes/${row.original.id}/edit`); }}>Edit</Button>
      </Box>
    ) },
  ], [navigate]);

  const table = useReactTable({ data: list.data?.data ?? [], columns, getCoreRowModel: getCoreRowModel() });

  async function exportCsv() {
    const response = await api.get("/changes/export", { params: queryParams, responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "changes.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const cards = summary.data?.cards;

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4">Change Management</Typography>
          <Typography color="text.secondary">Plan, assess, approve, schedule and manage IT changes</Typography>
          <Typography variant="body2" color="text.secondary">{titles[view] ?? "All Changes"}</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button variant="contained" color="secondary" startIcon={<PieChartOutlinedIcon />} onClick={() => setDashboardOpen(true)}>Dashboard</Button>
          <Button variant="contained" onClick={() => navigate("/changes/new")}>Add Change</Button>
          <Button variant="outlined" onClick={() => void exportCsv()}>Export</Button>
          <Button variant="outlined" onClick={() => { void list.refetch(); void summary.refetch(); }}>Refresh</Button>
        </Box>
      </Box>
      {cards && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
          <MetricCard label="Total" value={cards.total} tone={metricTones.indigo} icon={<ChangeCircleOutlinedIcon fontSize="small" />} selected={!params.get("state") && !params.get("type") && !params.get("priority") && !params.get("assignmentGroupId") && (view === "all" || view === "")} onClick={() => { const next = new URLSearchParams(params); ["view", "state", "type", "priority", "assignmentGroupId"].forEach((key) => next.delete(key)); next.set("page", "1"); setParams(next); }} />
          <MetricCard label="My Changes" value={cards.mine ?? 0} tone={metricTones.indigo} icon={<PersonOutlinedIcon fontSize="small" />} filled selected={view === "mine"} onClick={() => selectView("mine")} />
          <MetricCard label="My Approvals" value={cards.pendingApprovals ?? 0} tone={metricTones.amber} icon={<HowToRegOutlinedIcon fontSize="small" />} selected={view === "pending_approvals"} onClick={() => selectView("pending_approvals")} />
          <MetricCard label="Emergency" value={cards.emergency ?? 0} tone={metricTones.rose} icon={<WarningAmberOutlinedIcon fontSize="small" />} selected={view === "emergency"} onClick={() => selectView("emergency")} />
          {([
            ["Draft", cards.draft, "DRAFT", metricTones.slate, <EditOutlinedIcon fontSize="small" />],
            ["Pending Approval", cards.pendingApproval, "PENDING_APPROVAL", metricTones.amber, <PendingOutlinedIcon fontSize="small" />],
            ["Approved", cards.approved, "APPROVED", metricTones.teal, <CheckCircleOutlinedIcon fontSize="small" />],
            ["Scheduled", cards.scheduled, "SCHEDULED", metricTones.violet, <CalendarMonthOutlinedIcon fontSize="small" />],
            ["In Progress", cards.implementing, "IMPLEMENTING", metricTones.cyan, <AutorenewIcon fontSize="small" />],
            ["Failed", cards.failed, "FAILED", metricTones.rose, <ErrorOutlinedIcon fontSize="small" />],
            ["Closed", cards.closed, "CLOSED", metricTones.green, <LockOutlinedIcon fontSize="small" />],
          ] as Array<[string, number, string, MetricTone, ReactNode]>).map(([label, value, state, tone, icon]) => (
            <MetricCard
              key={label}
              label={label}
              value={value}
              tone={tone}
              icon={icon}
              selected={view === "all" && (params.get("state") ?? "") === state}
              onClick={() => {
                const next = new URLSearchParams(params);
                if ((next.get("state") ?? "") === state) next.delete("state");
                else next.set("state", state);
                next.delete("view");
                next.set("page", "1");
                setParams(next);
              }}
            />
          ))}
        </Box>
      )}
      <ChangeDashboardDialog
        open={dashboardOpen}
        state={params.get("state") ?? ""}
        priority={params.get("priority") ?? ""}
        assignmentGroupId={params.get("assignmentGroupId") ?? ""}
        onSelect={applyChartFilter}
        onClose={() => setDashboardOpen(false)}
      />
      <ChangeFilters
        draft={draft}
        categories={categories.data ?? []}
        groups={groups.data ?? []}
        onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
        onApply={applyFilters}
        onClear={clearFilters}
      />
      <Paper sx={{ overflow: "auto", bgcolor: "#fff", backgroundImage: "none", border: "1px solid #e6ebf2", boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)" }}>
        {list.isFetching && <LinearProgress />}
        {list.isError && <Alert severity="error">{errorMessage(list.error)}</Alert>}
        <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 13, "& th, & td": { borderBottom: "1px solid", borderColor: "divider", p: 0.75, textAlign: "left", whiteSpace: "nowrap" } }}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const field = sortFields[header.id];
                  const active = params.get("sortBy") === field;
                  return (
                    <th key={header.id}>
                      {field ? (
                        <Button size="small" onClick={() => toggleSort(field)} sx={{ fontWeight: 700, textTransform: "uppercase" }}>
                          {flexRender(header.column.columnDef.header, header.getContext())}{active ? (params.get("sortOrder") === "desc" ? " ↓" : " ↑") : ""}
                        </Button>
                      ) : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} onClick={() => navigate(`/changes/${row.original.id}`)} style={{ cursor: "pointer" }}>
                {row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
              </tr>
            ))}
            {!list.isLoading && table.getRowModel().rows.length === 0 && (
              <tr><td colSpan={19}>No changes match these filters.</td></tr>
            )}
          </tbody>
        </Box>
        <TablePagination
          component="div"
          count={list.data?.pagination.totalRecords ?? 0}
          page={Math.max((list.data?.pagination.page ?? 1) - 1, 0)}
          onPageChange={(_event, page) => setFilter("page", String(page + 1))}
          rowsPerPage={Number(params.get("pageSize") ?? 25)}
          onRowsPerPageChange={(event) => setFilter("pageSize", event.target.value)}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Paper>
      {summary.data && (
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr" }, gap: 1 }}>
          <MiniTable title="Recent changes" rows={summary.data.recent} onOpen={(id) => navigate(`/changes/${id}`)} />
          <MiniTable title="Upcoming scheduled changes" rows={summary.data.upcoming} onOpen={(id) => navigate(`/changes/${id}`)} />
        </Box>
      )}
    </Box>
  );
}

function MiniTable({ title, rows, onOpen }: { title: string; rows: ChangeRow[]; onOpen: (id: string) => void }) {
  return (
    <Paper sx={{ p: 1.5 }}>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>{title}</Typography>
      {rows.length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
      {rows.map((row) => (
        <Box key={row.id} sx={{ display: "flex", justifyContent: "space-between", gap: 1, py: 0.5 }}>
          <RouterLink to={`/changes/${row.id}`} onClick={(event) => { event.preventDefault(); onOpen(row.id); }}>{row.number}</RouterLink>
          <Typography variant="body2" noWrap sx={{ flex: 1 }}>{row.shortDescription}</Typography>
          <Typography variant="caption">{row.state}</Typography>
        </Box>
      ))}
    </Paper>
  );
}


