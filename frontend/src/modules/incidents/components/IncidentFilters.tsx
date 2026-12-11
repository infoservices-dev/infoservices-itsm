import { Box, MenuItem, TextField } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { DateFilter, FilterBar } from "../../../shared/components/FilterBar";
import { UserLookup } from "../../../shared/components/UserLookup";
import { api } from "../../../shared/services/api";
import { priorities, priorityLabels, statuses, statusLabels } from "../../../shared/utilities/labels";

const OPEN = "NEW,ASSIGNED,IN_PROGRESS,ON_HOLD";

export const incidentFilterKeys = [
  "search",
  "status",
  "priority",
  "assignedTo",
  "assignmentGroupId",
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
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: async () => (await api.get<{ data: Array<{ id: string; name: string }> }>("/assignment-groups")).data.data,
  });
  return (
    <FilterBar
      onApply={onApply}
      onClear={onClear}
      sx={{
        gridTemplateColumns: { xs: "1fr", lg: "minmax(180px, 1fr) 140px 176px 148px 164px 148px 132px 132px" },
      }}
    >
      <TextField
        fullWidth
        size="small"
        label="Search"
        placeholder="Ticket or description"
        value={draft.search ?? ""}
        onChange={(event) => onChange("search", event.target.value)}
        slotProps={{ htmlInput: { "aria-label": "Search incidents" } }}
      />
      <TextField select size="small" label="Status" value={draft.status ?? ""} onChange={(event) => onChange("status", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        <MenuItem value={OPEN}>Open</MenuItem>
        {statuses.map((option) => <MenuItem key={option} value={option}>{statusLabels[option]}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label="Priority" value={draft.priority ?? ""} onChange={(event) => onChange("priority", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        {priorities.map((option) => <MenuItem key={option} value={option}>{priorityLabels[option]}</MenuItem>)}
      </TextField>
      <Box sx={{ minWidth: 0 }}>
        <UserLookup
          label="Assigned to"
          value={draft.assignedTo ?? ""}
          pinned={[{ id: "me", name: "Me" }, { id: "unassigned", name: "Unassigned" }]}
          onChange={(value) => onChange("assignedTo", value)}
        />
      </Box>
      <TextField select size="small" label="Assignment group" value={draft.assignmentGroupId ?? ""} onChange={(event) => onChange("assignmentGroupId", event.target.value)}>
        <MenuItem value="">All</MenuItem>
        <MenuItem value="mine">My group</MenuItem>
        <MenuItem value="unassigned">Unassigned</MenuItem>
        {groups.data?.map((group) => <MenuItem key={group.id} value={group.id}>{group.name}</MenuItem>)}
      </TextField>
      <Box sx={{ minWidth: 0 }}>
        <UserLookup
          label="Created by"
          value={draft.createdBy ?? ""}
          pinned={[{ id: "me", name: "Me" }]}
          onChange={(value) => onChange("createdBy", value)}
        />
      </Box>
      <DateFilter id="incident-created-from" label="Created from" value={draft.createdOnFrom ?? ""} onChange={(value) => onChange("createdOnFrom", value)} />
      <DateFilter id="incident-created-to" label="Created to" value={draft.createdOnTo ?? ""} onChange={(value) => onChange("createdOnTo", value)} />
    </FilterBar>
  );
}
