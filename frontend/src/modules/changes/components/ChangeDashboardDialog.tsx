import CloseIcon from "@mui/icons-material/Close";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { BaselineBars } from "../../../shared/components/BaselineBars";
import { api, errorMessage } from "../../../shared/services/api";
import { changeStates, pretty, priorities } from "../options";

interface Summary {
  byStatus: Array<{ state: string; count: number }>;
  byPriority: Array<{ priority: string | null; count: number }>;
  byAssignmentGroup: Array<{ groupId: string | null; groupName: string; count: number }>;
}

const stateColors: Record<string, string> = {
  DRAFT: "#64748b",
  SUBMITTED: "#0284c7",
  ASSESSMENT: "#0891b2",
  PENDING_APPROVAL: "#d97706",
  APPROVED: "#0f766e",
  SCHEDULED: "#7c3aed",
  IMPLEMENTING: "#ca8a04",
  IMPLEMENTED: "#16a34a",
  FAILED: "#e11d48",
  REJECTED: "#be123c",
  DEFERRED: "#6366f1",
  CANCELLED: "#9f1239",
  PENDING_REVIEW: "#ea580c",
  CLOSED: "#334155",
};

const priorityColors: Record<string, string> = {
  CRITICAL: "#dc2626",
  HIGH: "#ea580c",
  MODERATE: "#d97706",
  LOW: "#2563eb",
  PLANNING: "#64748b",
};

const groupColors = ["#0f766e", "#0891b2", "#0e7490", "#115e59", "#0369a1", "#047857", "#1d4ed8", "#6d28d9"];

export function ChangeDashboardDialog({
  open,
  state,
  priority,
  assignmentGroupId,
  onSelect,
  onClose,
}: {
  open: boolean;
  state: string;
  priority: string;
  assignmentGroupId: string;
  onSelect: (key: "state" | "priority" | "assignmentGroupId", value: string) => void;
  onClose: () => void;
}) {
  const summary = useQuery({
    queryKey: ["change-summary"],
    queryFn: async () => (await api.get<{ data: Summary }>("/changes/summary")).data.data,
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
      aria-labelledby="change-dashboard-title"
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
      slotProps={{
        backdrop: { sx: { backgroundColor: "rgba(15, 23, 42, 0.28)" } },
        paper: { sx: { mt: 4, mb: 2, overflow: "hidden", maxHeight: "none" } },
      }}
    >
      <DialogTitle id="change-dashboard-title" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, pr: 1.5 }}>
        Dashboard
        <IconButton aria-label="Close dashboard" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ overflow: "hidden" }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Select a bar to filter the change list. The list updates while this window stays open.</Typography>
        {summary.isLoading && <LinearProgress />}
        {summary.isError && <Alert severity="error">{errorMessage(summary.error)}</Alert>}
        {data && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 1.5 }}>
            <Box sx={{ gridColumn: { lg: "1 / -1" } }}>
              <BaselineBars
                title="By status"
                selected={state}
                onSelect={(value) => onSelect("state", value)}
                rows={changeStates.map((item) => ({
                  value: item,
                  label: pretty(item),
                  count: data.byStatus.find((row) => row.state === item)?.count ?? 0,
                  color: stateColors[item] ?? "#2563eb",
                }))}
              />
            </Box>
            <BaselineBars
              title="By priority"
              selected={priority}
              onSelect={(value) => onSelect("priority", value)}
              rows={priorities.map((item) => ({
                value: item,
                label: pretty(item),
                count: data.byPriority.find((row) => row.priority === item)?.count ?? 0,
                color: priorityColors[item] ?? "#2563eb",
              }))}
            />
            <BaselineBars
              title="By group"
              selected={assignmentGroupId}
              onSelect={(value) => onSelect("assignmentGroupId", value)}
              rows={data.byAssignmentGroup.map((row, index) => ({
                value: row.groupId ?? "unassigned",
                label: row.groupName,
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
