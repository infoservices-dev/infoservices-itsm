import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import LockResetOutlined from "@mui/icons-material/LockResetOutlined";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import PersonOffOutlined from "@mui/icons-material/PersonOffOutlined";
import PersonOutlined from "@mui/icons-material/PersonOutlined";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, InputLabel, LinearProgress, MenuItem, Paper, Select, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { FilterBar } from "../../shared/components/FilterBar";
import { api, errorMessage } from "../../shared/services/api";
import { label, priorityLabels } from "../../shared/utilities/labels";

type AccessRole = "Admin" | "User";

interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  employeeId: string;
  accessRole: AccessRole;
  isActive: boolean;
}

interface DirectoryUser {
  id: string;
  name: string;
  email: string;
}

interface AssignmentGroupRow {
  id: string;
  name: string;
  description: string | null;
  members: DirectoryUser[];
}

const emptyUser = { firstName: "", lastName: "", email: "", employeeId: "", accessRole: "User" as AccessRole, status: "Active" as "Active" | "Inactive", password: "" };
type UserForm = typeof emptyUser & { id?: string };
type UserStatusFilter = "" | "Active" | "Inactive";
type UserRoleFilter = "" | AccessRole;
type UserSortChoice = "default" | "name-asc" | "name-desc" | "employeeId" | "role";

interface UserFilters {
  search: string;
  role: UserRoleFilter;
  status: UserStatusFilter;
  sort: UserSortChoice;
}

const emptyFilters: UserFilters = { search: "", role: "", status: "", sort: "default" };

const flatButton = {
  boxShadow: "none",
  backgroundImage: "none",
  transform: "none",
  "&:hover, &:active": { boxShadow: "none", transform: "none", backgroundImage: "none" },
};

const panel = {
  bgcolor: "#fff",
  backgroundImage: "none",
  border: "1px solid #e6ebf2",
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
};

function userPayload(user: AdminUser, overrides: Partial<UserForm> = {}) {
  return {
    firstName: overrides.firstName ?? user.firstName,
    lastName: overrides.lastName ?? user.lastName,
    email: overrides.email ?? user.email,
    employeeId: overrides.employeeId ?? user.employeeId,
    accessRole: overrides.accessRole ?? user.accessRole,
    status: overrides.status ?? (user.isActive ? "Active" : "Inactive"),
    password: overrides.password || undefined,
  };
}

function sortParams(sort: UserSortChoice): { sort: "name" | "employeeId" | "role"; direction: "asc" | "desc" } {
  if (sort === "name-desc") return { sort: "name", direction: "desc" };
  if (sort === "employeeId") return { sort: "employeeId", direction: "asc" };
  if (sort === "role") return { sort: "role", direction: "asc" };
  return { sort: "name", direction: "asc" };
}

function shareOf(part: number, total: number): string {
  if (total === 0) return "0% of total";
  return `${Math.round((part / total) * 100)}% of total`;
}

export function UsersAdminPage() {
  const queryClient = useQueryClient();
  const { user: session } = useAuth();
  const [draft, setDraft] = useState<UserForm | null>(null);
  const [passwordFor, setPasswordFor] = useState<AdminUser | null>(null);
  const [password, setPassword] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [filters, setFilters] = useState<UserFilters>(emptyFilters);
  const [applied, setApplied] = useState<UserFilters>(emptyFilters);
  const sorting = sortParams(applied.sort);
  const directory = useQuery({
    queryKey: ["admin-users", "directory"],
    queryFn: async () => (await api.get<{ data: AdminUser[] }>("/users", { params: { pageSize: 100, includeInactive: true } })).data.data,
  });
  const query = useQuery({
    queryKey: ["admin-users", "list", applied],
    queryFn: async () => (await api.get<{ data: AdminUser[] }>("/users", {
      params: {
        pageSize: 100,
        includeInactive: true,
        search: applied.search.trim() || undefined,
        status: applied.status || undefined,
        accessRole: applied.role || undefined,
        sort: sorting.sort,
        direction: sorting.direction,
      },
    })).data.data,
  });
  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  const save = useMutation({
    mutationFn: async (input: UserForm) => {
      const body = { firstName: input.firstName, lastName: input.lastName, email: input.email, employeeId: input.employeeId, accessRole: input.accessRole, status: input.status, password: input.password || undefined };
      if (input.id) return api.patch(`/users/${input.id}`, body);
      return api.post("/users", body);
    },
    onSuccess: async () => {
      setDraft(null);
      setPasswordFor(null);
      setFormError(null);
      await refresh();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });
  const patchUser = useMutation({
    mutationFn: async (input: { user: AdminUser; overrides: Partial<UserForm> }) => api.patch(`/users/${input.user.id}`, userPayload(input.user, input.overrides)),
    onSuccess: async () => {
      setPasswordFor(null);
      setFormError(null);
      await refresh();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });
  const people = directory.data ?? [];
  const activeCount = people.filter((user) => user.isActive).length;
  const inactiveCount = people.length - activeCount;

  function applyFilters(next: UserFilters = filters) {
    setFilters(next);
    setApplied(next);
  }

  function openEditor(user: AdminUser) {
    setFormError(null);
    setDraft({ firstName: user.firstName, lastName: user.lastName, email: user.email, employeeId: user.employeeId, accessRole: user.accessRole, status: user.isActive ? "Active" : "Inactive", password: "", id: user.id });
  }

  function openPassword(user: AdminUser) {
    setFormError(null);
    setPassword("");
    setPasswordFor(user);
  }

  const selected = (query.data ?? []).find((user) => user.id === selectedId) ?? (directory.data ?? []).find((user) => user.id === selectedId) ?? null;

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="h4">Users</Typography>
        <Button variant="contained" onClick={() => { setFormError(null); setDraft(emptyUser); }}>Add user</Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(180px, 280px))" }, gap: 2 }}>
        <UserStatCard label="All users" value={people.length} caption="Total registered" icon={<PeopleAltOutlined />} tone="#2563eb" tint="#dbeafe" selected={applied.status === ""} onClick={() => applyFilters({ ...filters, status: "" })} />
        <UserStatCard label="Active" value={activeCount} caption={shareOf(activeCount, people.length)} icon={<PersonOutlined />} tone="#16a34a" tint="#dcfce7" valueColor="#16a34a" selected={applied.status === "Active"} onClick={() => applyFilters({ ...filters, status: "Active" })} />
        <UserStatCard label="Inactive" value={inactiveCount} caption={shareOf(inactiveCount, people.length)} icon={<PersonOffOutlined />} tone="#e11d48" tint="#ffe4e6" valueColor="#e11d48" selected={applied.status === "Inactive"} onClick={() => applyFilters({ ...filters, status: "Inactive" })} />
      </Box>
      <Paper
        component="form"
        onSubmit={(event) => { event.preventDefault(); applyFilters(); }}
        sx={{ ...panel, p: 1.5, display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}
      >
        <TextField size="small" placeholder="Search name" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} slotProps={{ htmlInput: { "aria-label": "Search name" } }} sx={{ width: { xs: "100%", sm: 220 } }} />
        <FilterSelect label="Role" value={filters.role} onChange={(role) => setFilters((current) => ({ ...current, role: role as UserRoleFilter }))} options={[["", "All roles"], ["Admin", "Admin"], ["User", "User"]]} />
        <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters((current) => ({ ...current, status: status as UserStatusFilter }))} options={[["", "All status"], ["Active", "Active"], ["Inactive", "Inactive"]]} />
        <FilterSelect label="Sort by" value={filters.sort} onChange={(sort) => setFilters((current) => ({ ...current, sort: sort as UserSortChoice }))} options={[["default", "Default"], ["name-asc", "Name A–Z"], ["name-desc", "Name Z–A"], ["employeeId", "Employee ID"], ["role", "Role"]]} />
        <Box sx={{ flex: 1 }} />
        <Button type="submit" variant="contained" sx={{ ...flatButton, borderRadius: 999, px: 2.5 }}>Apply filters</Button>
        <Button type="button" variant="outlined" onClick={() => applyFilters(emptyFilters)} sx={{ ...flatButton, borderRadius: 999, color: "#334155", borderColor: "#d5deea" }}>Clear</Button>
      </Paper>
      {(query.isLoading || directory.isLoading) && <LinearProgress />}
      {query.isError && <Alert severity="error">{errorMessage(query.error)}</Alert>}
      {directory.isError && <Alert severity="error">{errorMessage(directory.error)}</Alert>}
      {formError && <Alert severity="error" onClose={() => setFormError(null)}>{formError}</Alert>}
      <Paper sx={{ ...panel, overflow: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {["First Name", "Last Name", "Email", "Role", "Status", "Actions"].map((heading) => (
                <TableCell key={heading} sx={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, color: "#64748b", whiteSpace: "nowrap", textTransform: "uppercase" }}>{heading}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {query.data?.length === 0 && <TableRow><TableCell colSpan={6}>No matching people.</TableCell></TableRow>}
            {query.data?.map((user) => {
              const self = user.id === session?.id;
              return (
                <TableRow key={user.id} hover onClick={() => setSelectedId(user.id)} sx={{ cursor: "pointer" }}>
                  <TableCell>{user.firstName}</TableCell>
                  <TableCell>{user.lastName}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.accessRole}</TableCell>
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <Tooltip title={self ? "You cannot change your own status." : ""}>
                      <Stack direction="row" sx={{ alignItems: "center", width: "fit-content" }}>
                        <Switch
                          checked={user.isActive}
                          disabled={self || patchUser.isPending}
                          onChange={() => patchUser.mutate({ user, overrides: { status: user.isActive ? "Inactive" : "Active" } })}
                          slotProps={{ input: { "aria-label": `${user.name} status` } }}
                          sx={{
                            "& .MuiSwitch-switchBase.Mui-checked": { color: "#16a34a" },
                            "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: "#16a34a", opacity: 1 },
                          }}
                        />
                        <Typography sx={{ fontSize: 12, fontWeight: 750, letterSpacing: 0.4, color: user.isActive ? "#16a34a" : "#94a3b8" }}>{user.isActive ? "ACTIVE" : "INACTIVE"}</Typography>
                      </Stack>
                    </Tooltip>
                  </TableCell>
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <UserActions onEdit={() => openEditor(user)} onResetPassword={() => openPassword(user)} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Paper>
      <Dialog open={draft !== null} onClose={() => setDraft(null)} fullWidth maxWidth="md">
        <DialogTitle>{draft?.id ? "Edit user" : "Add user"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, "&&": { paddingTop: "20px" } }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
            <TextField label="First name" value={draft?.firstName ?? ""} onChange={(event) => setDraft((current) => current && { ...current, firstName: event.target.value })} />
            <TextField label="Last name" value={draft?.lastName ?? ""} onChange={(event) => setDraft((current) => current && { ...current, lastName: event.target.value })} />
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
            <TextField label="Email" type="email" value={draft?.email ?? ""} onChange={(event) => setDraft((current) => current && { ...current, email: event.target.value })} />
            <TextField label="Employee ID" value={draft?.employeeId ?? ""} onChange={(event) => setDraft((current) => current && { ...current, employeeId: event.target.value })} />
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
            <FormControl>
              <InputLabel id="user-role">Role</InputLabel>
              <Select labelId="user-role" label="Role" value={draft?.accessRole ?? "User"} onChange={(event) => setDraft((current) => current && { ...current, accessRole: event.target.value as AccessRole })}>
                <MenuItem value="Admin">Admin</MenuItem>
                <MenuItem value="User">User</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel id="user-status">Status</InputLabel>
              <Select labelId="user-status" label="Status" value={draft?.status ?? "Active"} onChange={(event) => setDraft((current) => current && { ...current, status: event.target.value as "Active" | "Inactive" })} sx={{ color: (draft?.status ?? "Active") === "Active" ? "#15803d" : "#be123c", fontWeight: 700 }}>
                <MenuItem value="Active" sx={{ color: "#15803d" }}>Active</MenuItem>
                <MenuItem value="Inactive" sx={{ color: "#be123c" }}>Inactive</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <TextField label={draft?.id ? "New password" : "Password"} type="password" value={draft?.password ?? ""} helperText={draft?.id ? "Leave blank to keep the current password." : "At least 8 characters."} onChange={(event) => setDraft((current) => current && { ...current, password: event.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(null)}>Cancel</Button>
          <Button variant="contained" disabled={save.isPending || !draft} onClick={() => draft && save.mutate(draft)}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={passwordFor !== null} onClose={() => setPasswordFor(null)} fullWidth maxWidth="xs">
        <DialogTitle>Reset password</DialogTitle>
        <DialogContent sx={{ "&&": { paddingTop: "20px" } }}>
          <TextField label="New password" type="password" value={password} helperText="At least 8 characters." fullWidth onChange={(event) => setPassword(event.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordFor(null)}>Cancel</Button>
          <Button variant="contained" disabled={password.length < 8 || patchUser.isPending || !passwordFor} onClick={() => passwordFor && patchUser.mutate({ user: passwordFor, overrides: { password } })}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={selected !== null} onClose={() => setSelectedId(null)} fullWidth maxWidth="sm">
        {selected && (
          <>
            <DialogTitle component="div" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
              <Typography component="span" variant="h6" sx={{ minWidth: 0 }}>{selected.name}</Typography>
              <UserActions onEdit={() => openEditor(selected)} onResetPassword={() => openPassword(selected)} />
            </DialogTitle>
            <DialogContent>
              <Box sx={{ display: "grid", gridTemplateColumns: "140px 1fr", rowGap: 1.25, columnGap: 2, pt: 0.5 }}>
                <DetailLabel>First name</DetailLabel><Typography>{selected.firstName}</Typography>
                <DetailLabel>Last name</DetailLabel><Typography>{selected.lastName}</Typography>
                <DetailLabel>Email</DetailLabel><Typography>{selected.email}</Typography>
                <DetailLabel>Employee ID</DetailLabel><Typography>{selected.employeeId}</Typography>
                <DetailLabel>Role</DetailLabel><Typography>{selected.accessRole}</Typography>
                <DetailLabel>Status</DetailLabel><Typography sx={{ color: selected.isActive ? "#16a34a" : "#e11d48", fontWeight: 700 }}>{selected.isActive ? "Active" : "Inactive"}</Typography>
              </Box>
            </DialogContent>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

function UserStatCard({
  label,
  value,
  caption,
  icon,
  tone,
  tint,
  valueColor = "#1b2430",
  selected,
  onClick,
}: {
  label: string;
  value: number;
  caption: string;
  icon: ReactNode;
  tone: string;
  tint: string;
  valueColor?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      sx={{
        appearance: "none",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        width: "100%",
        textAlign: "left",
        cursor: "pointer",
        borderRadius: 3,
        px: 2,
        py: 1.75,
        bgcolor: "#fff",
        border: "1px solid",
        borderColor: selected ? "#2563eb" : "#e6ebf2",
        boxShadow: selected ? "0 0 0 3px #dbeafe" : "0 1px 2px rgba(15, 23, 42, 0.04)",
        "&:hover": { borderColor: "#2563eb" },
      }}
    >
      <Box sx={{ width: 44, height: 44, borderRadius: 2, bgcolor: tint, color: tone, display: "grid", placeItems: "center", flexShrink: 0 }}>{icon}</Box>
      <Box>
        <Typography sx={{ color: "#64748b", fontSize: 13, fontWeight: 700, textTransform: "uppercase" }}>{label}</Typography>
        <Typography sx={{ color: valueColor, fontSize: 28, fontWeight: 750, lineHeight: 1.1 }}>{value}</Typography>
        <Typography sx={{ color: valueColor === "#1b2430" ? "#94a3b8" : valueColor, fontSize: 12, fontWeight: 650 }}>{caption}</Typography>
      </Box>
    </Box>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <Select displayEmpty value={value} onChange={(event) => onChange(event.target.value)} slotProps={{ input: { "aria-label": label } }}>
        {options.map(([optionValue, optionLabel]) => <MenuItem key={optionValue || "all"} value={optionValue}>{optionLabel}</MenuItem>)}
      </Select>
    </FormControl>
  );
}

function UserActions({ onEdit, onResetPassword }: { onEdit: () => void; onResetPassword: () => void }) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
      <ActionButton label="Edit" icon={<EditOutlined />} onClick={onEdit} />
      <ActionButton label="Reset Password" icon={<LockResetOutlined />} onClick={onResetPassword} />
    </Stack>
  );
}

function DetailLabel({ children }: { children: ReactNode }) {
  return <Typography sx={{ color: "#64748b", fontWeight: 650 }}>{children}</Typography>;
}

function ActionButton({ label, icon, onClick, disabled }: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={icon}
      disabled={disabled}
      onClick={(event) => { event.stopPropagation(); onClick(); }}
      sx={{
        ...flatButton,
        borderRadius: 999,
        textTransform: "none",
        fontWeight: 650,
        whiteSpace: "nowrap",
        borderColor: "#c7d2fe",
        color: "#2563eb",
        px: 1.25,
        "&:hover, &:active": { ...flatButton["&:hover, &:active"], bgcolor: "#eff6ff", borderColor: "#93c5fd" },
        "&.Mui-disabled": { color: "#94a3b8", borderColor: "#e2e8f0" },
      }}
    >
      {label}
    </Button>
  );
}

export function GroupsAdminPage() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ id?: string; name: string; description: string; memberIds: string[] } | null>(null);
  const [memberQuery, setMemberQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: async () => (await api.get<{ data: AssignmentGroupRow[] }>("/assignment-groups")).data.data,
  });
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await api.get<{ data: AdminUser[] }>("/users", { params: { pageSize: 100 } })).data.data,
  });
  const save = useMutation({
    mutationFn: async (input: { id?: string; name: string; description: string; memberIds: string[] }) => {
      const body = { name: input.name, description: input.description };
      const saved = input.id
        ? await api.patch<{ data: AssignmentGroupRow }>(`/assignment-groups/${input.id}`, body)
        : await api.post<{ data: AssignmentGroupRow }>("/assignment-groups", body);
      await api.put(`/assignment-groups/${saved.data.data.id}/members`, { userIds: input.memberIds });
    },
    onSuccess: async () => {
      setDraft(null);
      setMemberQuery("");
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
    onError: (error) => setFormError(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/assignment-groups/${id}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["groups"] }),
  });
  const memberQueryText = memberQuery.trim().toLowerCase();
  const visibleMembers = [...(users.data ?? [])]
    .filter((user) => memberQueryText.length === 0 || `${user.name} ${user.email}`.toLowerCase().includes(memberQueryText))
    .sort((left, right) => left.name.localeCompare(right.name));

  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h4">Assignment Groups</Typography>
        <Button variant="contained" onClick={() => { setFormError(null); setMemberQuery(""); setDraft({ name: "", description: "", memberIds: [] }); }}>Add group</Button>
      </Stack>
      {groups.isLoading && <LinearProgress />}
      {groups.isError && <Alert severity="error">{errorMessage(groups.error)}</Alert>}
      {remove.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(remove.error)}</Alert>}
      <Table size="small">
        <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Description</TableCell><TableCell>Members</TableCell><TableCell /></TableRow></TableHead>
        <TableBody>
          {groups.data?.map((group) => (
            <TableRow key={group.id}>
              <TableCell>{group.name}</TableCell>
              <TableCell>{group.description}</TableCell>
              <TableCell>{group.members.map((member) => member.name).join(", ") || "—"}</TableCell>
              <TableCell align="right">
                <Button size="small" onClick={() => { setFormError(null); setMemberQuery(""); setDraft({ id: group.id, name: group.name, description: group.description ?? "", memberIds: group.members.map((member) => member.id) }); }}>Edit</Button>
                <Button size="small" color="error" onClick={() => { if (window.confirm(`Delete ${group.name}?`)) remove.mutate(group.id); }}>Delete</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={draft !== null} onClose={() => { setDraft(null); setMemberQuery(""); }} fullWidth maxWidth="md">
        <DialogTitle>{draft?.id ? "Edit group" : "Add group"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, "&&": { paddingTop: "20px" } }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
            <TextField label="Name" value={draft?.name ?? ""} onChange={(event) => setDraft((current) => current && { ...current, name: event.target.value })} />
            <TextField label="Description" value={draft?.description ?? ""} onChange={(event) => setDraft((current) => current && { ...current, description: event.target.value })} />
          </Box>
          <Box>
            <Stack direction="row" sx={{ alignItems: "center", gap: 2, mb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 650 }}>Members</Typography>
              <TextField
                size="small"
                placeholder="Search"
                value={memberQuery}
                onChange={(event) => setMemberQuery(event.target.value)}
                slotProps={{ htmlInput: { "aria-label": "Search members" } }}
                sx={{ width: 260 }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ ml: "auto" }}>{draft?.memberIds.length ?? 0} selected</Typography>
            </Stack>
            <Box role="group" aria-label="Members" sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, maxHeight: 360, overflow: "auto", bgcolor: "#fff" }}>
              {visibleMembers.length === 0 && <Typography sx={{ px: 2, py: 1.5 }} color="text.secondary">No matching people.</Typography>}
              {visibleMembers.map((user) => {
                const checked = draft?.memberIds.includes(user.id) ?? false;
                return (
                  <Box
                    key={user.id}
                    component="label"
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      px: 1.5,
                      py: 0.5,
                      cursor: "pointer",
                      borderBottom: "1px solid",
                      borderColor: "divider",
                      bgcolor: checked ? "rgba(29, 78, 216, 0.07)" : "transparent",
                      "&:last-child": { borderBottom: 0 },
                      "&:hover": { bgcolor: checked ? "rgba(29, 78, 216, 0.12)" : "action.hover" },
                    }}
                  >
                    <Checkbox
                      size="small"
                      checked={checked}
                      slotProps={{ input: { "aria-label": user.name } }}
                      onChange={() => setDraft((current) => current && { ...current, memberIds: checked ? current.memberIds.filter((id) => id !== user.id) : [...current.memberIds, user.id] })}
                    />
                    <Typography sx={{ flex: 1 }}>{user.name}</Typography>
                    <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDraft(null); setMemberQuery(""); }}>Cancel</Button>
          <Button variant="contained" disabled={save.isPending || !draft?.name.trim()} onClick={() => draft && save.mutate(draft)}>Save</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

interface CategoryRow {
  id: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
}

type CategoryFilters = { search: string; status: "all" | "Active" | "Inactive" };
type CategoryDraft =
  | { mode: "create"; name: string; kind: "category" | "subcategory"; parentId: string }
  | { mode: "edit"; id: string; name: string };

const emptyCategoryFilters: CategoryFilters = { search: "", status: "all" };

export function CategoriesAdminPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<CategoryFilters>(emptyCategoryFilters);
  const [applied, setApplied] = useState<CategoryFilters>(emptyCategoryFilters);
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const categories = useQuery({
    queryKey: ["categories", "admin"],
    queryFn: async () => (await api.get<{ data: CategoryRow[] }>("/categories", { params: { includeInactive: true } })).data.data,
  });
  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["categories"] });
  const save = useMutation({
    mutationFn: async (input: CategoryDraft) => {
      if (input.mode === "edit") return api.patch(`/categories/${input.id}`, { name: input.name.trim() });
      return api.post("/categories", { name: input.name.trim(), parentId: input.kind === "subcategory" ? input.parentId : null });
    },
    onSuccess: async () => {
      setDraft(null);
      setFormError(null);
      await refresh();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });
  const setActive = useMutation({
    mutationFn: async (input: { id: string; isActive: boolean }) => api.patch(`/categories/${input.id}`, { isActive: input.isActive }),
    onSuccess: async () => {
      setFormError(null);
      await refresh();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const rows = categories.data ?? [];
  const parents = rows.filter((row) => !row.parentId).sort((left, right) => left.name.localeCompare(right.name));
  const childrenOf = (id: string) => rows.filter((row) => row.parentId === id).sort((left, right) => left.name.localeCompare(right.name));
  const queryText = applied.search.trim().toLowerCase();
  const matchesStatus = (row: CategoryRow) => applied.status === "all" || (applied.status === "Active" ? row.isActive : !row.isActive);
  const matchesName = (row: CategoryRow) => !queryText || row.name.toLowerCase().includes(queryText);
  const groups = parents.flatMap((parent) => {
    const children = childrenOf(parent.id);
    const statusChildren = children.filter(matchesStatus);
    if (!queryText) {
      if (matchesStatus(parent)) return [{ parent, children: statusChildren }];
      if (statusChildren.length > 0) return [{ parent, children: statusChildren }];
      return [];
    }
    if (matchesName(parent) && matchesStatus(parent)) return [{ parent, children: statusChildren }];
    const namedChildren = statusChildren.filter(matchesName);
    if (namedChildren.length > 0) return [{ parent, children: namedChildren }];
    return [];
  });

  function openCreate(parentId = "") {
    setFormError(null);
    setDraft({ mode: "create", name: "", kind: parentId ? "subcategory" : "category", parentId });
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4">Categories & Sub-categories</Typography>
          <Typography color="text.secondary">Add a category, then add the subcategories that belong under it.</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddOutlined />} onClick={() => openCreate()} sx={flatButton}>Add category</Button>
      </Stack>
      <FilterBar onApply={() => setApplied(filters)} onClear={() => { setFilters(emptyCategoryFilters); setApplied(emptyCategoryFilters); }}>
        <TextField size="small" label="Search" placeholder="Category or subcategory" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} slotProps={{ htmlInput: { "aria-label": "Search categories" } }} />
        <TextField select size="small" label="Status" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as CategoryFilters["status"] }))}>
          <MenuItem value="all">All</MenuItem>
          <MenuItem value="Active">Active</MenuItem>
          <MenuItem value="Inactive">Inactive</MenuItem>
        </TextField>
      </FilterBar>
      {categories.isLoading && <LinearProgress />}
      {categories.isError && <Alert severity="error">{errorMessage(categories.error)}</Alert>}
      {formError && !draft && <Alert severity="error" onClose={() => setFormError(null)}>{formError}</Alert>}
      <Paper sx={{ ...panel, overflow: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {["Name", "Type", "Status", "Actions"].map((heading) => (
                <TableCell key={heading} sx={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, color: "#64748b", whiteSpace: "nowrap", textTransform: "uppercase" }}>{heading}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.length === 0 && !categories.isLoading && (
              <TableRow><TableCell colSpan={4}>No categories match these filters.</TableCell></TableRow>
            )}
            {groups.map(({ parent, children }) => (
              <CategoryGroup
                key={parent.id}
                parent={parent}
                children={children}
                pending={setActive.isPending}
                onEdit={(row) => { setFormError(null); setDraft({ mode: "edit", id: row.id, name: row.name }); }}
                onAddSubcategory={() => openCreate(parent.id)}
                onToggle={(row) => setActive.mutate({ id: row.id, isActive: !row.isActive })}
              />
            ))}
          </TableBody>
        </Table>
      </Paper>
      <Dialog open={draft !== null} onClose={() => setDraft(null)} fullWidth maxWidth="sm">
        <DialogTitle>{draft?.mode === "edit" ? "Edit name" : draft?.kind === "subcategory" ? "Add subcategory" : "Add category"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, "&&": { paddingTop: "20px" } }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <TextField label="Name" value={draft?.name ?? ""} autoFocus onChange={(event) => setDraft((current) => current && { ...current, name: event.target.value })} />
          {draft?.mode === "create" && (
            <TextField select label="Type" value={draft.kind} onChange={(event) => setDraft((current) => current && current.mode === "create" ? { ...current, kind: event.target.value as "category" | "subcategory", parentId: event.target.value === "category" ? "" : (current.parentId || parents.find((parent) => parent.isActive)?.id || "") } : current)}>
              <MenuItem value="category">Category</MenuItem>
              <MenuItem value="subcategory">Subcategory</MenuItem>
            </TextField>
          )}
          {draft?.mode === "create" && draft.kind === "subcategory" && (
            <TextField select label="Category" value={draft.parentId} onChange={(event) => setDraft((current) => current && current.mode === "create" ? { ...current, parentId: event.target.value } : current)}>
              {parents.map((parent) => <MenuItem key={parent.id} value={parent.id} disabled={!parent.isActive}>{parent.name}{parent.isActive ? "" : " (Inactive)"}</MenuItem>)}
            </TextField>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(null)}>Cancel</Button>
          <Button variant="contained" disabled={save.isPending || !draft?.name.trim() || (draft?.mode === "create" && draft.kind === "subcategory" && !draft.parentId)} onClick={() => draft && save.mutate(draft)}>
            {draft?.mode === "edit" ? "Save" : "Add"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function CategoryGroup({
  parent,
  children,
  pending,
  onEdit,
  onAddSubcategory,
  onToggle,
}: {
  parent: CategoryRow;
  children: CategoryRow[];
  pending: boolean;
  onEdit: (row: CategoryRow) => void;
  onAddSubcategory: () => void;
  onToggle: (row: CategoryRow) => void;
}) {
  return (
    <>
      <CategoryLine row={parent} kind="Category" pending={pending} onEdit={() => onEdit(parent)} onToggle={() => onToggle(parent)} />
      {children.map((child) => (
        <CategoryLine key={child.id} row={child} kind="Subcategory" nested pending={pending} onEdit={() => onEdit(child)} onToggle={() => onToggle(child)} />
      ))}
      <TableRow>
        <TableCell colSpan={4} sx={{ pl: 5, py: 1, borderBottom: "1px solid #e6ebf2" }}>
          <Button size="small" startIcon={<AddOutlined />} disabled={!parent.isActive} onClick={onAddSubcategory} sx={{ ...flatButton, textTransform: "none" }}>
            Add subcategory
          </Button>
        </TableCell>
      </TableRow>
    </>
  );
}

function CategoryLine({
  row,
  kind,
  nested = false,
  pending,
  onEdit,
  onToggle,
}: {
  row: CategoryRow;
  kind: "Category" | "Subcategory";
  nested?: boolean;
  pending: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  return (
    <TableRow hover sx={{ bgcolor: nested ? "#f8fafc" : "#fff" }}>
      <TableCell sx={{ pl: nested ? 5 : 2, fontWeight: nested ? 500 : 700 }}>{row.name}</TableCell>
      <TableCell>{kind}</TableCell>
      <TableCell>
        <Stack direction="row" sx={{ alignItems: "center", width: "fit-content" }}>
          <Switch
            checked={row.isActive}
            disabled={pending}
            onChange={onToggle}
            slotProps={{ input: { "aria-label": `${row.name} status` } }}
            sx={{
              "& .MuiSwitch-switchBase.Mui-checked": { color: "#16a34a" },
              "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: "#16a34a", opacity: 1 },
            }}
          />
          <Typography sx={{ fontSize: 12, fontWeight: 750, letterSpacing: 0.4, color: row.isActive ? "#16a34a" : "#94a3b8" }}>{row.isActive ? "ACTIVE" : "INACTIVE"}</Typography>
        </Stack>
      </TableCell>
      <TableCell><ActionButton label="Edit" icon={<EditOutlined />} onClick={onEdit} /></TableCell>
    </TableRow>
  );
}

export function ConfigurationItemsPage() {
  return <SimpleTable title="Configuration Items" path="/configuration-items" columns={["name", "ciType", "description"]} />;
}

export function SettingsPage() {
  const matrix = useQuery({ queryKey: ["matrix"], queryFn: async () => (await api.get<{ data: Array<{ impact: string; urgency: string; calculatedPriority: string }> }>("/configuration/priority-matrix")).data.data });
  const transitions = useQuery({ queryKey: ["transitions"], queryFn: async () => (await api.get<{ data: Array<{ fromStatus: string; toStatus: string }> }>("/configuration/status-transitions")).data.data });
  return (
    <Paper sx={{ p: 2, display: "grid", gap: 2 }}>
      <Typography variant="h4">System Settings</Typography>
      <Typography color="text.secondary">Priority and status rules are stored in the database and enforced by the API.</Typography>
      {matrix.isError && <Alert severity="error">{errorMessage(matrix.error)}</Alert>}
      <Typography variant="h6">Priority matrix</Typography>
      <Table size="small">
        <TableHead><TableRow><TableCell>Impact</TableCell><TableCell>Urgency</TableCell><TableCell>Priority</TableCell></TableRow></TableHead>
        <TableBody>{matrix.data?.map((row) => <TableRow key={`${row.impact}-${row.urgency}`}><TableCell>{row.impact}</TableCell><TableCell>{row.urgency}</TableCell><TableCell>{label(priorityLabels, row.calculatedPriority)}</TableCell></TableRow>)}</TableBody>
      </Table>
      <Typography variant="h6">Status transitions</Typography>
      <Table size="small">
        <TableHead><TableRow><TableCell>From</TableCell><TableCell>To</TableCell></TableRow></TableHead>
        <TableBody>{transitions.data?.map((row) => <TableRow key={`${row.fromStatus}-${row.toStatus}`}><TableCell>{row.fromStatus}</TableCell><TableCell>{row.toStatus}</TableCell></TableRow>)}</TableBody>
      </Table>
    </Paper>
  );
}

function SimpleTable({ title, path, columns }: { title: string; path: string; columns: string[] }) {
  const query = useQuery({
    queryKey: ["admin", path],
    queryFn: async () => (await api.get<{ data: Array<Record<string, unknown>> }>(path, { params: { pageSize: 100 } })).data.data,
  });
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h4" gutterBottom>{title}</Typography>
      {query.isLoading && <LinearProgress />}
      {query.isError && <Alert severity="error">{errorMessage(query.error)}</Alert>}
      <Table size="small">
        <TableHead><TableRow>{columns.map((column) => <TableCell key={column}>{column}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {query.data?.map((row, index) => (
            <TableRow key={String(row.id ?? index)}>
              {columns.map((column) => <TableCell key={column}>{formatCell(row[column])}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}

function formatCell(value: unknown): string {
  if (value == null) return "—";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}
