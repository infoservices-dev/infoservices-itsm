import { MenuItem, TextField } from "@mui/material";
import { DateFilter, FilterBar } from "../../../shared/components/FilterBar";
import { UserLookup } from "../../../shared/components/UserLookup";
import { priorities, priorityLabels, severities, severityLabels, statuses, statusLabels } from "../../../shared/utilities/labels";

const OPEN = "NEW,ASSIGNED,IN_PROGRESS,ON_HOLD";

export const incidentFilterKeys = [
  "search",
  "status",
  "severity",
  "priority",
  "assignedTo",
  "createdBy",
  "createdOnFrom",
  "createdOnTo",
] as const;

export function IncidentFilters({
  draft,
  onChange,
  onApply,
  onClear,
}: {
  draft: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onApply: () => void;
  onClear: () => void;
}) {
  return (
    <FilterBar onApply={onApply} onClear={onClear}>
      <TextField
        size="small"
        label="Search"
        placeholder="Ticket or description"
        value={draft.search ?? ""}
        onChange={(event) => onChange("search", event.target.value)}
        sx={{ gridColumn: { xs: "1 / -1", lg: "span 2" } }}
        slotProps={{ htmlInput: { "aria-label": "Search incidents" } }}
      />
      <TextField select size="small" label="Status" value={draft.status ?? ""} onChange={(event) => onChange("status", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        <MenuItem value={OPEN}>Open</MenuItem>
        {statuses.map((option) => <MenuItem key={option} value={option}>{statusLabels[option]}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Severity" value={draft.severity ?? ""} onChange={(event) => onChange("severity", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {severities.map((option) => <MenuItem key={option} value={option}>{severityLabels[option]}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Priority" value={draft.priority ?? ""} onChange={(event) => onChange("priority", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {priorities.map((option) => <MenuItem key={option} value={option}>{priorityLabels[option]}</MenuItem>)}
      </TextField>
      <UserLookup label="Assigned to" value={draft.assignedTo ?? ""} onChange={(value) => onChange("assignedTo", value)} />
      <UserLookup label="Created by" value={draft.createdBy ?? ""} onChange={(value) => onChange("createdBy", value)} />
      <DateFilter id="incident-created-from" label="Created from" value={draft.createdOnFrom ?? ""} onChange={(value) => onChange("createdOnFrom", value)} />
      <DateFilter id="incident-created-to" label="Created to" value={draft.createdOnTo ?? ""} onChange={(value) => onChange("createdOnTo", value)} />
    </FilterBar>
  );
}
