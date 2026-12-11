import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import { UserLookup } from "../../../shared/components/UserLookup";
import { api, errorMessage } from "../../../shared/services/api";
import { useAuth } from "../../auth/AuthContext";
import { useNotify } from "../../../app/notify";
import { formatFullDateTime } from "../../../shared/utilities/format";
import { impactLabels, impacts, label, priorityFrom, priorityLabels, statusLabels, urgencyLabels } from "../../../shared/utilities/labels";
import { ActivityTimeline } from "../components/ActivityTimeline";
import type { IncidentDetail } from "../types";
import { emptyIncidentForm, incidentSchema, type IncidentFormValues } from "../validation/incidentSchema";

interface Named { id: string; name: string; parentId?: string | null }
interface Group { id: string; name: string }

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ATTACHMENT_TYPES = new Set(["image/png", "image/jpeg", "application/pdf"]);

function attachmentProblem(file: File): string | null {
  const extension = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
  const extensionOk = extension === ".png" || extension === ".jpg" || extension === ".jpeg" || extension === ".pdf";
  if (!extensionOk || (file.type && !ATTACHMENT_TYPES.has(file.type))) return `${file.name} must be a PNG, JPG, or PDF.`;
  if (file.size <= 0) return `${file.name} is empty.`;
  if (file.size > MAX_ATTACHMENT_BYTES) return `${file.name} is larger than 5 MB.`;
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function nullable(value?: string) {
  return value ? value : null;
}

export function IncidentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [status, setStatus] = useState("NEW");
  const form = useForm<IncidentFormValues>({ resolver: zodResolver(incidentSchema), defaultValues: emptyIncidentForm });
  const allowNavigation = useRef(false);
  const blocker = useBlocker(() => (form.formState.isDirty || attachments.length > 0) && !allowNavigation.current);
  const incident = useQuery({
    queryKey: ["incident", id],
    enabled: editing,
    queryFn: async () => (await api.get<{ data: IncidentDetail }>(`/incidents/${id}`)).data.data,
  });
  const categories = useQuery({ queryKey: ["categories"], queryFn: async () => (await api.get<{ data: Named[] }>("/categories")).data.data });
  const groups = useQuery({ queryKey: ["groups"], queryFn: async () => (await api.get<{ data: Group[] }>("/assignment-groups")).data.data });
  const codes = useQuery({
    queryKey: ["resolution-codes"],
    enabled: editing,
    queryFn: async () => (await api.get<{ data: Array<{ code: string; label: string }> }>("/configuration/resolution-codes")).data.data,
  });
  useEffect(() => {
    const record = incident.data;
    if (!record) return;
    form.reset({
      ...emptyIncidentForm,
      shortDescription: record.shortDescription,
      description: record.description,
      categoryId: record.categoryId ?? "",
      subcategoryId: record.subcategoryId ?? "",
      callerId: record.callerId ?? "",
      requestedForId: record.requestedForId ?? record.callerId ?? "",
      contactInformation: record.contactInformation ?? "",
      configurationItemId: record.configurationItemId ?? "",
      businessServiceId: record.businessServiceId ?? "",
      affectedLocation: record.affectedLocation ?? "",
      priority: record.priority as IncidentFormValues["priority"],
      impact: record.impact as IncidentFormValues["impact"],
      urgency: record.urgency as IncidentFormValues["urgency"],
      severity: record.severity as IncidentFormValues["severity"],
      impactedUsers: record.impactedUsers,
      assignmentGroupId: record.assignmentGroupId ?? "",
      assignedToId: record.assignedToId ?? "",
      resolutionCode: record.resolutionCode ?? "",
      resolutionNotes: record.resolutionNotes ?? "",
    });
    setStatus(record.status);
  }, [form, incident.data]);

  useEffect(() => {
    if (editing || !user?.id || form.getValues("requestedForId")) return;
    form.setValue("requestedForId", user.id);
  }, [editing, form, user]);

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!form.formState.isDirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [form.formState.isDirty]);

  const groupId = form.watch("assignmentGroupId");
  const generatedPriority = priorityFrom(form.watch("impact"), form.watch("urgency"));
  const parents = categories.data?.filter((category) => !category.parentId) ?? [];
  const children = categories.data?.filter((category) => category.parentId === form.watch("categoryId")) ?? [];

  const save = useMutation({
    mutationFn: async (values: IncidentFormValues) => {
      const body = {
        shortDescription: values.shortDescription,
        description: values.description,
        categoryId: nullable(values.categoryId),
        subcategoryId: nullable(values.subcategoryId),
        requestedForId: nullable(values.requestedForId) ?? user?.id ?? null,
        impact: values.impact,
        urgency: values.urgency,
        severity: values.severity,
        impactedUsers: Number(values.impactedUsers),
        assignmentGroupId: nullable(values.assignmentGroupId),
      };
      if (!id) {
        return (await api.post<{ data: IncidentDetail }>("/incidents", {
          ...body,
          callerId: user?.id ?? null,
          initialWorkNote: values.initialWorkNote || undefined,
        })).data.data;
      }
      const groupChanged = (values.assignmentGroupId ?? "") !== (incident.data?.assignmentGroupId ?? "");
      return (await api.patch<{ data: IncidentDetail }>(`/incidents/${id}`, {
        ...body,
        version: incident.data?.version,
        status: status === incident.data?.status ? undefined : status,
        assignedToId: groupChanged ? null : undefined,
        resolutionCode: values.resolutionCode || null,
        resolutionNotes: values.resolutionNotes || null,
      })).data.data;
    },
    onSuccess: async (record) => {
      form.reset(form.getValues());
      await queryClient.invalidateQueries({ queryKey: ["incidents"] });
      await queryClient.invalidateQueries({ queryKey: ["incident", record.id] });
      notify("Incident saved.");
      return record;
    },
    onError: (error) => setSubmitError(errorMessage(error)),
  });

  async function persist(closeAfter: boolean) {
    setSubmitError("");
    const valid = await form.trigger();
    if (!valid) return;
    const record = await save.mutateAsync(form.getValues());
    if (!id && attachments.length > 0) {
      try {
        for (const file of attachments) {
          const body = new FormData();
          body.append("file", file);
          await api.post(`/incidents/${record.id}/attachments`, body);
        }
      } catch (error) {
        allowNavigation.current = true;
        notify(`Incident saved. ${errorMessage(error)}`, "error");
        navigate(`/incidents/${record.id}/edit`, { replace: true });
        return;
      }
    }
    allowNavigation.current = true;
    form.reset(form.getValues());
    setAttachments([]);
    if (closeAfter) navigate("/incidents");
    else if (!id) navigate(`/incidents/${record.id}/edit`, { replace: true });
  }

  function addAttachments(list: FileList | null) {
    if (!list) return;
    const problems: string[] = [];
    const next = [...attachments];
    for (const file of list) {
      const problem = attachmentProblem(file);
      if (problem) problems.push(problem);
      else if (!next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) next.push(file);
    }
    setAttachments(next);
    setAttachmentError(problems.join(" "));
  }

  return (
    <Box component="form" noValidate sx={{ display: "grid", gap: 2 }} onSubmit={(event) => { event.preventDefault(); void persist(false); }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4">{editing ? "Edit Incident" : "New Incident"}</Typography>
          <Typography color="text.secondary">Ticket numbers and audit fields are assigned by the service.</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {editing ? (
            <>
              <Button type="submit" variant="outlined" disabled={save.isPending}>Save</Button>
              <Button variant="contained" color="secondary" disabled={save.isPending} onClick={() => void persist(true)}>Save & Close</Button>
            </>
          ) : (
            <>
              <Button type="submit" variant="outlined" disabled={save.isPending}>Save</Button>
              <Button type="submit" variant="contained" disabled={save.isPending}>Submit</Button>
            </>
          )}
          <Button onClick={() => navigate("/incidents")}>Cancel</Button>
          {incident.data?.permissions.canResolve && (
            <Button color="success" variant="outlined" onClick={() => setStatus("RESOLVED")}>Resolve</Button>
          )}
        </Box>
      </Box>
      {submitError && <Alert severity="error">{submitError}</Alert>}
      {incident.isError && <Alert severity="error">{errorMessage(incident.error)}</Alert>}
      <Section title="Incident information">
        <Facts items={[
          ["Incident number", incident.data?.ticketNumber ?? "Assigned when you save"],
          ["Priority", label(priorityLabels, generatedPriority)],
          ["Status", label(statusLabels, editing ? status : (groupId ? "ASSIGNED" : "NEW"))],
          ["Caller / Requested By", incident.data?.caller?.name ?? user?.name ?? "—"],
        ]} />
        <TextField size="small" label="Short Description" required {...form.register("shortDescription")} error={Boolean(form.formState.errors.shortDescription)} helperText={form.formState.errors.shortDescription?.message} />
        <UserLookup label="Requested For" value={form.watch("requestedForId") || user?.id || ""} initial={incident.data?.requestedFor ?? incident.data?.caller ?? (user ? { id: user.id, name: user.name, email: user.email } : null)} onChange={(value) => form.setValue("requestedForId", value, { shouldDirty: true })} />
        <TextField size="small" select label="Category" value={form.watch("categoryId") ?? ""} onChange={(event) => { form.setValue("categoryId", event.target.value, { shouldDirty: true }); form.setValue("subcategoryId", ""); }}>
          <MenuItem value="">None</MenuItem>
          {parents.map((category) => <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Subcategory" value={form.watch("subcategoryId") ?? ""} onChange={(event) => form.setValue("subcategoryId", event.target.value, { shouldDirty: true })}>
          <MenuItem value="">None</MenuItem>
          {children.map((category) => <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Detailed Description" required multiline minRows={3} {...form.register("description")} error={Boolean(form.formState.errors.description)} helperText={form.formState.errors.description?.message} sx={{ gridColumn: { md: "1 / -1" } }} />
      </Section>
      <Section title="Impact and assignment">
        <Box sx={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
          <TextField size="small" select label="Impact" value={form.watch("impact")} onChange={(event) => form.setValue("impact", event.target.value as IncidentFormValues["impact"], { shouldDirty: true })}>
            {impacts.map((value) => <MenuItem key={value} value={value}>{impactLabels[value]}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Urgency" value={form.watch("urgency")} onChange={(event) => form.setValue("urgency", event.target.value as IncidentFormValues["urgency"], { shouldDirty: true })}>
            {impacts.map((value) => <MenuItem key={value} value={value}>{urgencyLabels[value]}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Assignment Group" value={groupId || "unassigned"} onChange={(event) => form.setValue("assignmentGroupId", event.target.value === "unassigned" ? "" : event.target.value, { shouldDirty: true })}>
            <MenuItem value="unassigned">Unassigned</MenuItem>
            {groups.data?.map((group) => <MenuItem key={group.id} value={group.id}>{group.name}</MenuItem>)}
          </TextField>
        </Box>
        {editing && <Fact label="Assigned on" value={formatFullDateTime(incident.data?.assignedOn)} />}
      </Section>
      {editing && (
      <Section title="Resolution">
        <TextField size="small" select label="Resolution Code" value={form.watch("resolutionCode") ?? ""} onChange={(event) => form.setValue("resolutionCode", event.target.value, { shouldDirty: true })}>
          <MenuItem value="">None</MenuItem>
          {codes.data?.map((code) => <MenuItem key={code.code} value={code.code}>{code.label}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Resolution Notes" multiline minRows={2} {...form.register("resolutionNotes")} helperText={status === "RESOLVED" ? "Required when resolving." : ""} />
        <Fact label="Resolved by" value={incident.data?.resolvedBy?.name ?? "—"} />
        <Fact label="Resolved on" value={formatFullDateTime(incident.data?.resolvedOn)} />
      </Section>
      )}
      <Section title="Notes">
        {!editing && <TextField size="small" label="Work Notes" multiline minRows={2} {...form.register("initialWorkNote")} sx={{ gridColumn: { md: "1 / -1" } }} />}
        {editing && <Box sx={{ gridColumn: { md: "1 / -1" } }}><ActivityTimeline items={incident.data?.activity ?? []} /></Box>}
      </Section>
      {!editing && (
      <Section title="Attachments">
        <Box sx={{ gridColumn: "1 / -1", display: "grid", gap: 1 }}>
          <Typography variant="body2" color="text.secondary">PNG, JPG, or PDF. Maximum 5 MB per file.</Typography>
          {attachmentError && <Alert severity="error">{attachmentError}</Alert>}
          <Button component="label" variant="outlined" sx={{ justifySelf: "start" }}>
            Choose files
            <input
              hidden
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg,application/pdf"
              multiple
              onChange={(event) => {
                addAttachments(event.target.files);
                event.target.value = "";
              }}
            />
          </Button>
          {attachments.map((file) => (
            <Box key={`${file.name}-${file.size}-${file.lastModified}`} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography sx={{ flex: 1 }}>{file.name}</Typography>
              <Typography variant="body2" color="text.secondary">{formatFileSize(file.size)}</Typography>
              <Button size="small" onClick={() => setAttachments((current) => current.filter((item) => item !== file))}>Remove</Button>
            </Box>
          ))}
        </Box>
      </Section>
      )}
      {editing && (
      <Section title="Audit">
        <Fact label="Created by" value={incident.data?.createdBy?.name ?? user?.name ?? "—"} />
        <Fact label="Created on" value={formatFullDateTime(incident.data?.createdAt)} />
        <Fact label="Updated by" value={incident.data?.updatedBy?.name ?? "—"} />
        <Fact label="Updated on" value={formatFullDateTime(incident.data?.updatedAt)} />
      </Section>
      )}
      <Dialog open={blocker.state === "blocked"}>
        <DialogTitle>Leave this incident?</DialogTitle>
        <DialogContent>Your unsaved changes will be lost.</DialogContent>
        <DialogActions>
          <Button onClick={() => blocker.reset?.()}>Stay</Button>
          <Button color="error" onClick={() => blocker.proceed?.()}>Leave</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>{title}</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2, alignItems: "start" }}>{children}</Box>
    </Paper>
  );
}

function Facts({ items }: { items: Array<[string, string]> }) {
  return (
    <Box sx={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
      {items.map(([name, value]) => <Fact key={name} label={name} value={value} />)}
    </Box>
  );
}

function Fact({ label: name, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{name}</Typography>
      <Typography variant="body1">{value}</Typography>
      {detail && <Typography variant="caption" color="text.secondary">{detail}</Typography>}
    </Box>
  );
}
