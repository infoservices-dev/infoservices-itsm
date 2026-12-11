import CloseIcon from "@mui/icons-material/Close";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, Paper, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { api, errorMessage } from "../../../shared/services/api";
import { label, priorityLabels, statusLabels } from "../../../shared/utilities/labels";

interface Summary {
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  byAssignmentGroup: Array<{ id: string | null; name: string; count: number }>;
}

const statusOrder = ["NEW", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED", "CANCELLED"];
const priorityOrder = ["P1", "P2", "P3", "P4", "P5"];

const statusColors: Record<string, string> = {
  NEW: "#0284c7",
  ASSIGNED: "#4f46e5",
  IN_PROGRESS: "#ca8a04",
  ON_HOLD: "#7e22ce",
  RESOLVED: "#16a34a",
  CLOSED: "#475569",
  CANCELLED: "#e11d48",
};

const priorityColors: Record<string, string> = {
  P1: "#dc2626",
  P2: "#ea580c",
  P3: "#d97706",
  P4: "#2563eb",
  P5: "#64748b",
};

const groupColors = ["#0f766e", "#0891b2", "#0e7490", "#115e59", "#0369a1", "#047857", "#1d4ed8", "#6d28d9"];

function VerticalBars({
  title,
  rows,
  selected,
  onSelect,
}: {
  title: string;
  rows: Array<{ value: string; label: string; count: number; color: string }>;
  selected: string;
  onSelect: (value: string) => void;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <Paper sx={{ p: 1.5, minWidth: 0, height: "100%", overflow: "visible" }}>
      <Typography sx={{ fontWeight: 700, textTransform: "uppercase", mb: 1 }}>{title}</Typography>
      {rows.length === 0 && <Typography variant="body2" color="text.secondary">No records yet.</Typography>}
      <Box sx={{ display: "flex", alignItems: "stretch", gap: 0.5 }}>
        {rows.map((row) => {
          const active = selected === row.value;
          const barHeight = row.count === 0 ? 4 : Math.max((row.count / max) * 100, 8);
          return (
            <Box
              key={row.value}
              component="button"
              type="button"
              aria-pressed={active}
              aria-label={`${row.count} ${row.label}`}
              onClick={() => onSelect(row.value)}
              sx={{
                appearance: "none",
                border: 0,
                background: "transparent",
                cursor: "pointer",
                flex: "1 1 0",
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                px: 0.25,
                borderRadius: 1.5,
                outline: active ? "2px solid #1e3a8a" : "2px solid transparent",
                bgcolor: active ? "#e8eefc" : "transparent",
                "&:hover": { bgcolor: active ? "#e8eefc" : "#f8fafc" },
              }}
            >
              <Box sx={{ height: 120, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", borderBottom: "2px solid #cbd5e1" }}>
                <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{row.count}</Typography>
                <Box sx={{ width: "100%", height: barHeight, bgcolor: row.color, borderRadius: "8px 8px 0 0" }} />
              </Box>
              <Typography variant="caption" sx={{ fontWeight: 700, textAlign: "center", lineHeight: 1.25, whiteSpace: "normal", overflowWrap: "break-word", width: "100%", pt: 0.75 }}>{row.label}</Typography>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
}

export function IncidentDashboardDialog({
  open,
  status,
  priority,
  assignmentGroupId,
  onSelect,
  onClose,
}: {
  open: boolean;
  status: string;
  priority: string;
  assignmentGroupId: string;
  onSelect: (key: "status" | "priority" | "assignmentGroupId", value: string) => void;
  onClose: () => void;
}) {
  const summary = useQuery({
    queryKey: ["incident-dashboard"],
    queryFn: async () => (await api.get<{ data: Summary }>("/incidents/summary")).data.data,
    enabled: open,
  });
  const data = summary.data;
  return (
    <Dialog
      open={open}
      onClose={(_event, reason) => {
        if (reason === "backdropClick" || reason === "escapeKeyDown") return;
      }}
      disableEscapeKeyDown
      fullWidth
      maxWidth="lg"
      aria-labelledby="incident-dashboard-title"
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
      slotProps={{
        backdrop: { sx: { backgroundColor: "rgba(15, 23, 42, 0.28)" } },
        paper: { sx: { mt: 4, mb: 2, overflow: "hidden", maxHeight: "none" } },
      }}
    >
      <DialogTitle id="incident-dashboard-title" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, pr: 1.5 }}>
        Dashboard
        <IconButton aria-label="Close dashboard" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ overflow: "hidden" }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Select a bar to filter the incident list. The list updates while this window stays open.</Typography>
        {summary.isLoading && <LinearProgress />}
        {summary.isError && <Alert severity="error">{errorMessage(summary.error)}</Alert>}
        {data && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr 1fr" }, gap: 1.5 }}>
            <VerticalBars
              title="By status"
              selected={status}
              onSelect={(value) => onSelect("status", value)}
              rows={statusOrder.map((status) => {
                const row = data.byStatus.find((item) => item.status === status);
                return { value: status, label: label(statusLabels, status), count: row?.count ?? 0, color: statusColors[status] ?? "#2563eb" };
              })}
            />
            <VerticalBars
              title="By priority"
              selected={priority}
              onSelect={(value) => onSelect("priority", value)}
              rows={priorityOrder.map((priority) => {
                const row = data.byPriority.find((item) => item.priority === priority);
                return { value: priority, label: label(priorityLabels, priority), count: row?.count ?? 0, color: priorityColors[priority] ?? "#2563eb" };
              })}
            />
            <VerticalBars
              title="By group"
              selected={assignmentGroupId}
              onSelect={(value) => onSelect("assignmentGroupId", value)}
              rows={data.byAssignmentGroup.map((row, index) => ({
                value: row.id ?? "unassigned",
                label: row.name,
                count: row.count,
                color: groupColors[index % groupColors.length],
              }))}
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, justifyContent: "flex-end" }}>
        <Button variant="contained" onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
