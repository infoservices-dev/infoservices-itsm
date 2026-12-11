import { MenuItem, TextField } from "@mui/material";
import { DateFilter, FilterBar } from "../../../shared/components/FilterBar";
import { UserLookup } from "../../../shared/components/UserLookup";
import { changeStates, pretty } from "../options";

export const changeFilterKeys = [
  "search",
  "type",
  "categoryId",
  "riskLevel",
  "impact",
  "priority",
  "state",
  "approvalStatus",
  "requestedById",
  "assignmentGroupId",
  "createdById",
  "plannedStart",
  "plannedEnd",
] as const;

const levels = ["VERY_HIGH", "HIGH", "MEDIUM", "LOW", "VERY_LOW"];
const changePriorities = ["CRITICAL", "HIGH", "MODERATE", "LOW", "PLANNING"];

export function ChangeFilters({
  draft,
  categories,
  groups,
  onChange,
  onApply,
  onClear,
}: {
  draft: Record<string, string>;
  categories: Array<{ id: string; name: string }>;
  groups: Array<{ id: string; name: string }>;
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
        slotProps={{ htmlInput: { "aria-label": "Search changes" } }}
      />
      <TextField select size="small" label="Type" value={draft.type ?? ""} onChange={(event) => onChange("type", event.target.value)} slotProps={{ select: { "aria-label": "Filter type" } }}>
        <MenuItem value="">All</MenuItem>
        {["STANDARD", "NORMAL", "EMERGENCY"].map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Category" value={draft.categoryId ?? ""} onChange={(event) => onChange("categoryId", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {categories.map((item) => <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Risk" value={draft.riskLevel ?? ""} onChange={(event) => onChange("riskLevel", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {levels.map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Impact" value={draft.impact ?? ""} onChange={(event) => onChange("impact", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {levels.map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Priority" value={draft.priority ?? ""} onChange={(event) => onChange("priority", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {changePriorities.map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="State" value={single(draft.state)} onChange={(event) => onChange("state", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {changeStates.map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Approval" value={draft.approvalStatus ?? ""} onChange={(event) => onChange("approvalStatus", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {["NOT_REQUESTED", "PENDING", "APPROVED", "REJECTED"].map((option) => <MenuItem key={option} value={option}>{pretty(option)}</MenuItem>)}
      </TextField>
      <UserLookup label="Requested by" value={draft.requestedById ?? ""} onChange={(value) => onChange("requestedById", value)} />
      <TextField select size="small" label="Assignment group" value={draft.assignmentGroupId ?? ""} onChange={(event) => onChange("assignmentGroupId", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {groups.map((item) => <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}
      </TextField>
      <UserLookup label="Created by" value={draft.createdById ?? ""} onChange={(value) => onChange("createdById", value)} />
      <DateFilter id="change-planned-start" label="Planned Start" value={draft.plannedStart ?? ""} onChange={(value) => onChange("plannedStart", value)} />
      <DateFilter id="change-planned-end" label="Planned End" value={draft.plannedEnd ?? ""} onChange={(value) => onChange("plannedEnd", value)} />
    </FilterBar>
  );
}

function single(value: string | undefined): string {
  if (!value || value.includes(",")) return "";
  return value;
}
