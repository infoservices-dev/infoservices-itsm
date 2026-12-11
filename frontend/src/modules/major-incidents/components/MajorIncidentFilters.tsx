import { MenuItem, TextField } from "@mui/material";
import { DateFilter, FilterBar } from "../../../shared/components/FilterBar";
import { UserLookup } from "../../../shared/components/UserLookup";
import { pretty } from "../../changes/options";
import { label, priorityLabels } from "../../../shared/utilities/labels";

const states = ["NEW", "DECLARED", "ACKNOWLEDGED", "INVESTIGATING", "MITIGATING", "MONITORING", "RESOLVED", "PENDING_PIR", "CLOSED", "CANCELLED"];

export const majorFilterKeys = [
  "search",
  "majorIncidentNumber",
  "shortDescription",
  "sourceIncidentNumber",
  "priority",
  "severity",
  "impactedUsersMin",
  "incidentCommanderId",
  "state",
  "declaredFrom",
  "acknowledgedFrom",
  "resolvedFrom",
  "createdById",
  "createdFrom",
  "updatedById",
  "updatedFrom",
] as const;

export function MajorIncidentFilters({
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
        placeholder="Number or description"
        value={draft.search ?? ""}
        onChange={(event) => onChange("search", event.target.value)}
        sx={{ gridColumn: { xs: "1 / -1", lg: "span 2" } }}
        slotProps={{ htmlInput: { "aria-label": "Search major incidents" } }}
      />
      <TextField size="small" label="Number" value={draft.majorIncidentNumber ?? ""} onChange={(event) => onChange("majorIncidentNumber", event.target.value)} />
      <TextField size="small" label="Description" value={draft.shortDescription ?? ""} onChange={(event) => onChange("shortDescription", event.target.value)} />
      <TextField size="small" label="Source incident" value={draft.sourceIncidentNumber ?? ""} onChange={(event) => onChange("sourceIncidentNumber", event.target.value)} />
      <TextField select size="small" label="Priority" value={draft.priority ?? ""} onChange={(event) => onChange("priority", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {["P1", "P2", "P3", "P4", "P5"].map((option) => <MenuItem key={option} value={option}>{label(priorityLabels, option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Severity" value={draft.severity ?? ""} onChange={(event) => onChange("severity", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="State" value={draft.state ?? ""} onChange={(event) => onChange("state", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {states.map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField size="small" type="number" label="Impacted users min" value={draft.impactedUsersMin ?? ""} onChange={(event) => onChange("impactedUsersMin", event.target.value)} />
      <UserLookup label="Commander" value={draft.incidentCommanderId ?? ""} onChange={(value) => onChange("incidentCommanderId", value)} />
      <UserLookup label="Created by" value={draft.createdById ?? ""} onChange={(value) => onChange("createdById", value)} />
      <UserLookup label="Updated by" value={draft.updatedById ?? ""} onChange={(value) => onChange("updatedById", value)} />
      <DateFilter id="major-declared-from" label="Declared from" value={draft.declaredFrom ?? ""} onChange={(value) => onChange("declaredFrom", value)} />
      <DateFilter id="major-acknowledged-from" label="Acknowledged from" value={draft.acknowledgedFrom ?? ""} onChange={(value) => onChange("acknowledgedFrom", value)} />
      <DateFilter id="major-resolved-from" label="Resolved from" value={draft.resolvedFrom ?? ""} onChange={(value) => onChange("resolvedFrom", value)} />
      <DateFilter id="major-created-from" label="Created from" value={draft.createdFrom ?? ""} onChange={(value) => onChange("createdFrom", value)} />
      <DateFilter id="major-updated-from" label="Updated from" value={draft.updatedFrom ?? ""} onChange={(value) => onChange("updatedFrom", value)} />
    </FilterBar>
  );
}
