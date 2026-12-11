import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import type { SortingState } from "@tanstack/react-table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useNotify } from "../../../app/notify";
import { useAuth } from "../../auth/AuthContext";
import { api, errorMessage } from "../../../shared/services/api";
import { label, priorityLabels, statusLabels } from "../../../shared/utilities/labels";
import { formatDateTime } from "../../../shared/utilities/format";
import type { IncidentListItem } from "../types";

const columns = [
  ["select", ""],
  ["edit", ""],
  ["ticketNumber", "Ticket #"],
  ["description", "Description"],
  ["priority", "Priority"],
  ["status", "Status"],
  ["assignedOn", "Assigned To"],
  ["createdAt", "Created By"],
  ["updatedAt", "Updated By"],
  ["actions", "Actions"],
] as const;

const columnWidths: Record<(typeof columns)[number][0], number> = {
  select: 48,
  edit: 48,
  ticketNumber: 118,
  description: 280,
  priority: 156,
  status: 132,
  assignedOn: 168,
  createdAt: 156,
  updatedAt: 156,
  actions: 148,
};
const tableMinWidth = Object.values(columnWidths).reduce((sum, width) => sum + width, 0);

const staticHeaders = new Set<string>(["select", "edit", "actions"]);
const bulkStatuses = ["NEW", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED", "CANCELLED"];

const swatch = {
  red: { bg: "#fee2e2", fg: "#991b1b" },
  orange: { bg: "#ffedd5", fg: "#9a3412" },
  amber: { bg: "#fef3c7", fg: "#92400e" },
  yellow: { bg: "#fef9c3", fg: "#854d0e" },
  blue: { bg: "#dbeafe", fg: "#1e40af" },
  sky: { bg: "#e0f2fe", fg: "#075985" },
  indigo: { bg: "#e0e7ff", fg: "#3730a3" },
  violet: { bg: "#f3e8ff", fg: "#6b21a8" },
  green: { bg: "#dcfce7", fg: "#166534" },
  slate: { bg: "#e2e8f0", fg: "#334155" },
  rose: { bg: "#ffe4e6", fg: "#9f1239" },
};

const priorityTone: Record<string, { bg: string; fg: string }> = {
  P1: swatch.red,
  P2: swatch.orange,
  P3: swatch.amber,
  P4: swatch.blue,
  P5: swatch.slate,
};

const statusTone: Record<string, { bg: string; fg: string }> = {
  NEW: swatch.sky,
  ASSIGNED: swatch.indigo,
  IN_PROGRESS: swatch.yellow,
  ON_HOLD: swatch.violet,
  RESOLVED: swatch.green,
  CLOSED: swatch.slate,
  CANCELLED: swatch.rose,
};

interface Group {
  id: string;
  name: string;
  members: Array<{ id: string; name: string }>;
}

function canChange(row: IncidentListItem) {
  return row.status !== "CLOSED" && row.status !== "CANCELLED";
}

function ToneLabel({ text, tone }: { text: string; tone: { bg: string; fg: string } }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        px: 1,
        py: 0.25,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        lineHeight: 1.5,
        color: tone.fg,
        backgroundColor: tone.bg,
      }}
    >
      {text}
    </Box>
  );
}

function Stacked({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <Box>
      <Typography variant="body2">{primary}</Typography>
      <Typography variant="body2" color="text.secondary">{secondary}</Typography>
    </Box>
  );
}

export function IncidentTable({
  rows,
  sorting,
  onSort,
}: {
  rows: IncidentListItem[];
  sorting: SortingState;
  onSort: (id: string) => void;
}) {
  const navigate = useNavigate();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [resolutionCode, setResolutionCode] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<{ kind: "assign" | "transfer"; row: IncidentListItem } | null>(null);
  const [workNote, setWorkNote] = useState("");
  const [groupId, setGroupId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [actionError, setActionError] = useState("");
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: async () => (await api.get<{ data: Group[] }>("/assignment-groups")).data.data,
  });
  const codes = useQuery({
    queryKey: ["resolution-codes"],
    enabled: bulkStatus === "RESOLVED",
    queryFn: async () => (await api.get<{ data: Array<{ code: string; label: string }> }>("/configuration/resolution-codes")).data.data,
  });
  const activeSort = sorting[0]?.id;
  const selectableIds = useMemo(() => rows.filter(canChange).map((row) => row.id), [rows]);
  const selectedOnPage = selected.filter((id) => selectableIds.includes(id));
  const allChecked = selectableIds.length > 0 && selectedOnPage.length === selectableIds.length;
  const members = groups.data?.find((group) => group.id === groupId)?.members ?? [];
  const myGroups = (groups.data ?? []).filter((group) => user?.groupIds.includes(group.id));

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleAll() {
    setSelected(allChecked ? selected.filter((id) => !selectableIds.includes(id)) : [...new Set([...selected, ...selectableIds])]);
  }

  function openAction(kind: "assign" | "transfer", row: IncidentListItem) {
    setAction({ kind, row });
    setWorkNote(kind === "assign" ? "Assigned to Me" : "");
    setActionError("");
    const belongs = (groups.data ?? []).filter((group) => user?.groupIds.includes(group.id));
    const onMyGroup = Boolean(row.assignmentGroupId && belongs.some((group) => group.id === row.assignmentGroupId));
    setGroupId(kind === "assign" && belongs.length > 1 ? (onMyGroup ? row.assignmentGroupId ?? "" : "") : row.assignmentGroupId ?? "");
    setAssigneeId(kind === "assign" ? user?.id ?? "" : row.assignedTo?.id ?? "");
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["incidents"] });
    await queryClient.invalidateQueries({ queryKey: ["incident-summary"] });
  }

  async function applyStatus() {
    if (!bulkStatus) return;
    if (bulkStatus === "RESOLVED" && (!resolutionCode || resolutionNotes.trim().length < 5)) {
      setBulkError("Resolution code and notes are required.");
      return;
    }
    const chosen = rows.filter((row) => selected.includes(row.id));
    setBusy(true);
    setBulkError("");
    const failures: string[] = [];
    let updated = 0;
    for (const row of chosen) {
      try {
        await api.patch(`/incidents/${row.id}/status`, {
          version: row.version,
          status: bulkStatus,
          ...(bulkStatus === "RESOLVED" ? { resolutionCode, resolutionNotes: resolutionNotes.trim() } : {}),
        });
        updated += 1;
      } catch (error) {
        failures.push(`${row.ticketNumber}: ${errorMessage(error)}`);
      }
    }
    setBusy(false);
    setSelected((current) => current.filter((id) => !chosen.some((row) => row.id === id)));
    await refresh();
    if (failures.length > 0) setBulkError(`${updated} updated. ${failures.join(" ")}`);
    else notify(updated === 1 ? "Updated 1 incident." : `Updated ${updated} incidents.`);
  }

  async function submitAction() {
    if (!action || !user) return;
    const note = workNote.trim();
    if (note.length < 5) {
      setActionError("Enter a work note of at least 5 characters.");
      return;
    }
    if (action.kind === "assign" && myGroups.length > 1 && !groupId) {
      setActionError("Select an assignment group.");
      return;
    }
    const assignmentGroupId = action.kind === "transfer"
      ? groupId || null
      : myGroups.length > 1
        ? groupId
        : action.row.assignmentGroupId ?? myGroups[0]?.id ?? null;
    const assignedToId = action.kind === "assign" ? user.id : assigneeId || null;
    if (action.kind === "transfer" && !assignedToId) {
      setActionError("Select the person to transfer this incident to.");
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      await api.post(`/incidents/${action.row.id}/assign`, {
        version: action.row.version,
        assignmentGroupId,
        assignedToId,
        workNote: note,
      });
      setAction(null);
      notify(action.kind === "assign" ? "Incident assigned to you." : "Incident transferred.");
      await refresh();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box>
      {selectedOnPage.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", flexWrap: "wrap", p: 1.5 }}>
          <Typography sx={{ pt: 1 }}>{selectedOnPage.length} selected</Typography>
          <TextField select size="small" label="Status" value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value)} sx={{ minWidth: 180 }}>
            {bulkStatuses.map((status) => <MenuItem key={status} value={status}>{label(statusLabels, status)}</MenuItem>)}
          </TextField>
          {bulkStatus === "RESOLVED" && (
            <>
              <TextField select size="small" label="Resolution Code" value={resolutionCode} onChange={(event) => setResolutionCode(event.target.value)} sx={{ minWidth: 180 }}>
                {(codes.data ?? []).map((code) => <MenuItem key={code.code} value={code.code}>{code.label}</MenuItem>)}
              </TextField>
              <TextField size="small" label="Resolution Notes" value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} sx={{ minWidth: 240 }} />
            </>
          )}
          <Button variant="contained" disabled={busy || !bulkStatus} onClick={() => void applyStatus()} sx={{ mt: 0.25 }}>Update status</Button>
          {bulkError && <Alert severity="error" sx={{ flexBasis: "100%" }}>{bulkError}</Alert>}
        </Box>
      )}
      <Box sx={{ overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: tableMinWidth, width: "100%", tableLayout: "fixed" }}>
          <colgroup>
            {columns.map(([id]) => <col key={id} style={{ width: columnWidths[id] }} />)}
          </colgroup>
          <TableHead>
            <TableRow>
              {columns.map(([id, header]) => (
                <TableCell
                  key={id}
                  padding={id === "select" ? "checkbox" : "normal"}
                  sortDirection={activeSort === id ? (sorting[0]?.desc ? "desc" : "asc") : false}
                  sx={{ width: columnWidths[id], overflow: "hidden", whiteSpace: id === "description" ? "normal" : "nowrap" }}
                >
                  {id === "select" ? (
                    <Checkbox
                      size="small"
                      checked={allChecked}
                      indeterminate={!allChecked && selectedOnPage.length > 0}
                      disabled={selectableIds.length === 0}
                      slotProps={{ input: { "aria-label": "Select all incidents" } }}
                      onChange={toggleAll}
                    />
                  ) : staticHeaders.has(id) ? header : (
                    <TableSortLabel active={activeSort === id} direction={activeSort === id && !sorting[0]?.desc ? "asc" : "desc"} onClick={() => onSort(id)}>
                      {header}
                    </TableSortLabel>
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                hover
                onClick={() => navigate(`/incidents/${row.id}`)}
                sx={{ cursor: "pointer", "&.MuiTableRow-hover:hover": { backgroundColor: "#e8f2ff" } }}
              >
                <TableCell padding="checkbox" onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    size="small"
                    checked={selected.includes(row.id)}
                    disabled={!canChange(row)}
                    slotProps={{ input: { "aria-label": `Select ${row.ticketNumber}` } }}
                    onChange={() => toggle(row.id)}
                  />
                </TableCell>
                <TableCell onClick={(event) => event.stopPropagation()}>
                  {canChange(row) && (
                    <IconButton size="small" aria-label={`Edit ${row.ticketNumber}`} onClick={() => navigate(`/incidents/${row.id}/edit`)}>
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                  )}
                </TableCell>
                <TableCell sx={{ overflow: "hidden", whiteSpace: "nowrap" }}>
                  <RouterLink to={`/incidents/${row.id}`} onClick={(event) => event.stopPropagation()}>{row.ticketNumber}</RouterLink>
                </TableCell>
                <TableCell sx={{ overflow: "hidden", whiteSpace: "normal", overflowWrap: "break-word" }}>{row.shortDescription}</TableCell>
                <TableCell sx={{ overflow: "hidden", whiteSpace: "nowrap" }}><ToneLabel text={label(priorityLabels, row.priority)} tone={priorityTone[row.priority] ?? swatch.slate} /></TableCell>
                <TableCell sx={{ overflow: "hidden", whiteSpace: "nowrap" }}><ToneLabel text={label(statusLabels, row.status)} tone={statusTone[row.status] ?? swatch.slate} /></TableCell>
                <TableCell sx={{ overflow: "hidden" }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: "#000" }}>{row.assignedTo?.name ?? "—"}</Typography>
                  <Typography variant="body2" sx={{ color: "#d81d1d" }}>({row.assignmentGroup?.name ?? "—"})</Typography>
                </TableCell>
                <TableCell>
                  <Stacked primary={row.createdBy?.name ?? "—"} secondary={formatDateTime(row.createdAt)} />
                </TableCell>
                <TableCell>
                  <Stacked primary={row.updatedBy?.name ?? "—"} secondary={formatDateTime(row.updatedAt)} />
                </TableCell>
                <TableCell onClick={(event) => event.stopPropagation()}>
                  {canChange(row) && (
                    <Button
                      size="small"
                      onClick={() => openAction(row.assignedTo ? "transfer" : "assign", row)}
                      sx={row.assignedTo ? {
                        borderRadius: 999,
                        px: 1.5,
                        fontWeight: 650,
                        textTransform: "none",
                        color: "#9a3412",
                        backgroundColor: "#ffedd5",
                        boxShadow: "none",
                        backgroundImage: "none",
                        "&:hover": { backgroundColor: "#fed7aa", boxShadow: "none", transform: "none" },
                      } : {
                        borderRadius: 999,
                        px: 1.5,
                        fontWeight: 650,
                        textTransform: "none",
                        color: "#1e3a8a",
                        backgroundColor: "#dbeafe",
                        boxShadow: "none",
                        backgroundImage: "none",
                        "&:hover": { backgroundColor: "#bfdbfe", boxShadow: "none", transform: "none" },
                      }}
                    >
                      {row.assignedTo ? "Transfer" : "Assign to Me"}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Dialog open={Boolean(action)} onClose={() => { if (!busy) setAction(null); }} fullWidth>
        <DialogTitle>{action?.kind === "transfer" ? "Transfer" : "Assign to me"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: 1 }}>
          {actionError && <Alert severity="error">{actionError}</Alert>}
          {action?.kind === "assign" && myGroups.length > 1 && (
            <TextField select label="Assignment Group" value={groupId} onChange={(event) => setGroupId(event.target.value)}>
              {myGroups.map((group) => <MenuItem key={group.id} value={group.id}>{group.name}</MenuItem>)}
            </TextField>
          )}
          {action?.kind === "transfer" && (
            <>
              <TextField select label="Assignment Group" value={groupId} onChange={(event) => { setGroupId(event.target.value); setAssigneeId(""); }}>
                {(groups.data ?? []).map((group) => <MenuItem key={group.id} value={group.id}>{group.name}</MenuItem>)}
              </TextField>
              <TextField select label="Assigned To" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
                {members.map((member) => <MenuItem key={member.id} value={member.id}>{member.name}</MenuItem>)}
              </TextField>
            </>
          )}
          <TextField label="Work Notes" multiline minRows={3} value={workNote} onChange={(event) => setWorkNote(event.target.value)} helperText="Enter the reason for this assignment." />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAction(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={() => void submitAction()}>{action?.kind === "transfer" ? "Transfer" : "Assign to Me"}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
