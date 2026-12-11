import { Alert, Box, Button, Chip, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { useNotify } from "../../../app/notify";
import { UserLookup } from "../../../shared/components/UserLookup";
import { api, errorMessage } from "../../../shared/services/api";
import { formatDateTime } from "../../../shared/utilities/format";
import { label, priorityLabels } from "../../../shared/utilities/labels";
import type { MajorIncidentDetail } from "../types";

const nextStates: Record<string, string[]> = {
  NEW: ["DECLARED", "ACKNOWLEDGED", "CANCELLED"],
  DECLARED: ["ACKNOWLEDGED", "CANCELLED"],
  ACKNOWLEDGED: ["INVESTIGATING", "CANCELLED"],
  INVESTIGATING: ["MITIGATING", "CANCELLED"],
  MITIGATING: ["INVESTIGATING", "MONITORING", "CANCELLED"],
  MONITORING: ["INVESTIGATING", "RESOLVED", "CANCELLED"],
  RESOLVED: ["INVESTIGATING", "PENDING_PIR", "CANCELLED"],
  PENDING_PIR: ["INVESTIGATING", "CLOSED", "CANCELLED"],
};

export function CommandCenterPage() {
  const { id = "" } = useParams();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState("TEAM");
  const [commanderId, setCommanderId] = useState("");
  const [relatedId, setRelatedId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [message, setMessage] = useState("");
  const [template, setTemplate] = useState("INITIAL");
  const [finding, setFinding] = useState("");
  const [decision, setDecision] = useState("");
  const [bridge, setBridge] = useState("");
  const [resolution, setResolution] = useState("");
  const [restoration, setRestoration] = useState("");
  const [comment, setComment] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [actionText, setActionText] = useState("");
  const recordQuery = useQuery({
    queryKey: ["major-incident", id],
    queryFn: async () => (await api.get<{ data: MajorIncidentDetail }>(`/major-incidents/${id}`)).data.data,
    refetchInterval: 8000,
  });
  const correlations = useQuery({
    queryKey: ["major-correlations", id],
    queryFn: async () => (await api.get<{ data: Array<{ id: string; majorIncidentNumber: string; reasons: string[] }> }>(`/major-incidents/correlations`, { params: { id } })).data.data,
  });
  const record = recordQuery.data;

  const run = useMutation({
    mutationFn: async (task: () => Promise<unknown>) => task(),
    onSuccess: async () => {
      notify("Major incident updated.");
      await queryClient.invalidateQueries({ queryKey: ["major-incident", id] });
      await queryClient.invalidateQueries({ queryKey: ["major-incidents"] });
    },
    onError: (error) => notify(errorMessage(error), "error"),
  });

  if (!record) return <Typography>{recordQuery.isLoading ? "Loading command center…" : "Major incident not found."}</Typography>;
  const p1 = record.priority === "P1";

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h4" color={p1 ? "error" : "warning.dark"}>{record.majorIncidentNumber}</Typography>
          <Typography>{record.shortDescription}</Typography>
        </Box>
        <Button component={RouterLink} to={`/major-incidents/${record.id}/edit`} variant="outlined">Edit record</Button>
      </Box>
      {record.reviewRequired && <Alert severity="warning">Priority was downgraded. {record.reviewReason} Cancellation or reclassification needs a justification.</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { lg: "1.4fr 1fr" }, gap: 2 }}>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6">Incident overview</Typography>
          <Info label="Priority" value={label(priorityLabels, record.priority)} />
          <Info label="Severity" value={record.severity} />
          <Info label="State" value={record.state} />
          <Info label="Business service" value={record.businessService?.name} />
          <Info label="Description" value={record.description} />
          <Info label="Business impact" value={record.businessImpact} />
          <Info label="Impacted users" value={String(record.impactedUsers)} />
          <Info label="Incident commander" value={record.incidentCommander?.name} />
          <Info label="Technical lead" value={record.technicalLead?.name} />
          <Info label="Declared" value={formatDateTime(record.declaredAt)} />
          <Info label="Acknowledged" value={formatDateTime(record.acknowledgedAt)} />
          <Info label="Elapsed" value={`${record.elapsedMinutes} minutes`} />
          <Info label="Restoration" value={record.serviceValidationStatus ?? record.restorationSummary} />
          <Typography variant="body2" sx={{ mt: 1 }}>Source {record.sourceIncident ? <Typography component={RouterLink} to={`/incidents/${record.sourceIncident.id}`}>{record.sourceIncident.ticketNumber}</Typography> : "—"} · {record.declarationType}</Typography>
          <Typography variant="body2" color="text.secondary">{record.declarationReason}</Typography>
        </Paper>
        <Paper sx={{ p: 2, display: "grid", gap: 1, alignContent: "start" }}>
          <Typography variant="h6">Lifecycle</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {(nextStates[record.state] ?? []).map((state) => (
              <Button key={state} variant={state === "CANCELLED" ? "outlined" : "contained"} color={state === "CANCELLED" ? "error" : "primary"} disabled={run.isPending} onClick={() => void run.mutate(() => api.patch(`/major-incidents/${id}/state`, { version: record.version, state, comment: comment || undefined }))}>{state}</Button>
            ))}
          </Box>
          <TextField label="Transition comment" value={comment} onChange={(event) => setComment(event.target.value)} helperText="Cancellation requires a justification." />
          <Typography variant="subtitle2">Response targets</Typography>
          {record.sla.map((item) => (
            <Typography key={item.metric} variant="body2" color={item.breached ? "error" : item.warning ? "warning.dark" : "text.primary"}>
              {item.metric}: target {item.targetMinutes}m · actual {item.actualMinutes ?? "—"} · remaining {item.remainingMinutes ?? "—"} · {item.breached ? "Breached" : item.complete ? "Met" : "Open"}
            </Typography>
          ))}
        </Paper>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { lg: "1fr 1fr" }, gap: 2 }}>
        <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
          <Typography variant="h6">Response team</Typography>
          {record.teamMembers.map((member) => (
            <Box key={member.id} sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
              <Typography variant="body2">{member.user?.name} · {member.role} · {member.participationStatus}{member.availability ? ` · ${member.availability}` : ""}</Typography>
              <Button size="small" onClick={() => void run.mutate(() => api.delete(`/major-incidents/${id}/team-members/${member.id}`))}>Remove</Button>
            </Box>
          ))}
          <UserLookup label="Incident commander" value={commanderId} onChange={setCommanderId} />
          <Button variant="contained" onClick={() => commanderId && void run.mutate(() => api.post(`/major-incidents/${id}/assign-commander`, { version: record.version, incidentCommanderId: commanderId }))}>Assign commander</Button>
          <Button onClick={() => commanderId && void run.mutate(() => api.post(`/major-incidents/${id}/team-members`, { userId: commanderId, role: "TECHNICAL_LEAD", responsibilities: "Technical response" }))}>Add as technical lead</Button>
        </Paper>
        <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
          <Typography variant="h6">War room</Typography>
          <Typography variant="body2" color="text.secondary">Discussion refreshes automatically.</Typography>
          {record.notes.map((item) => (
            <Box key={item.id}>
              <Chip size="small" label={item.visibility} />
              <Typography variant="body2">{item.content}</Typography>
              <Typography variant="caption" color="text.secondary">{item.createdBy?.name} · {formatDateTime(item.createdAt)}</Typography>
            </Box>
          ))}
          {record.decisions.map((item) => <Typography key={item.id} variant="body2">Decision: {item.decision}</Typography>)}
          <TextField select label="Visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
            {["INTERNAL", "TEAM", "STAKEHOLDER", "RESOLUTION", "DECISION"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
          </TextField>
          <TextField label="Work note" value={note} onChange={(event) => setNote(event.target.value)} multiline minRows={2} />
          <Button variant="contained" onClick={() => note.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/notes`, { visibility, content: note }); setNote(""); })}>Add note</Button>
          <TextField label="Decision" value={decision} onChange={(event) => setDecision(event.target.value)} />
          <Button onClick={() => decision.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/decisions`, { decision }); setDecision(""); })}>Record decision</Button>
          <TextField label="Task" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} />
          <Button onClick={() => taskTitle.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/tasks`, { title: taskTitle }); setTaskTitle(""); })}>Add task</Button>
          {record.tasks.map((task) => <Typography key={task.id} variant="body2">{task.number} · {task.title} · {task.status} · {task.assignee?.name ?? "Unassigned"}</Typography>)}
          <TextField label="Bridge number" value={bridge} onChange={(event) => setBridge(event.target.value)} />
          <Button onClick={() => bridge.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/bridge`, { bridgeNumber: bridge }); setBridge(""); })}>Open bridge</Button>
          {record.bridges.map((item) => <Typography key={item.id} variant="body2">Bridge {item.bridgeNumber} · {item.details ?? "Open"}</Typography>)}
        </Paper>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { lg: "1fr 1fr" }, gap: 2 }}>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6">Related incidents</Typography>
          {record.relatedIncidents.map((incident) => (
            <Typography key={incident.id} component={RouterLink} to={`/incidents/${incident.id}`} sx={{ display: "block" }}>{incident.ticketNumber} · {label(priorityLabels, incident.priority)} · {incident.status} · {incident.assignedTo?.name ?? "Unassigned"}</Typography>
          ))}
          {record.sourceIncident && <Typography variant="body2">Source remains {record.sourceIncident.ticketNumber} and is never discarded.</Typography>}
          <TextField label="Incident id to associate" value={relatedId} onChange={(event) => setRelatedId(event.target.value)} sx={{ mt: 1 }} />
          <Button onClick={() => relatedId && void run.mutate(() => api.post(`/major-incidents/${id}/related-incidents`, { incidentId: relatedId }))}>Associate</Button>
        </Paper>
        <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
          <Typography variant="h6">Technical investigation</Typography>
          {record.investigations.map((item) => <Typography key={item.id} variant="body2">{item.kind}: {item.notes}{item.relatedChange ? ` · ${item.relatedChange.number}` : ""}</Typography>)}
          <TextField label="Finding" value={finding} onChange={(event) => setFinding(event.target.value)} />
          <Button onClick={() => finding.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/investigations`, { kind: "FINDING", notes: finding }); setFinding(""); })}>Add finding</Button>
          <Info label="Symptoms" value={record.symptoms} />
          <Info label="Workaround" value={record.workaround} />
        </Paper>
      </Box>
      <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
        <Typography variant="h6">Communication center</Typography>
        <TextField select label="Template" value={template} onChange={(event) => setTemplate(event.target.value)}>
          {["INITIAL", "DISRUPTION", "INVESTIGATION", "WORKAROUND", "RESTORATION", "RESOLUTION"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
        </TextField>
        <TextField label="Message" value={message} onChange={(event) => setMessage(event.target.value)} multiline minRows={2} />
        <Button variant="contained" onClick={() => message.trim() && void run.mutate(async () => { await api.post(`/major-incidents/${id}/communications`, { templateKey: template, recipientGroup: "Stakeholders", message }); setMessage(""); })}>Send in-app update</Button>
        {record.communications.map((item) => <Typography key={item.id} variant="body2">{item.templateKey} · {item.recipientGroup} · {item.status} · {item.createdBy?.name} · {formatDateTime(item.createdAt)} — {item.message}</Typography>)}
      </Paper>
      <Box sx={{ display: "grid", gridTemplateColumns: { lg: "1fr 1fr" }, gap: 2 }}>
        <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
          <Typography variant="h6">Resolution</Typography>
          <TextField label="Resolution code" value={resolution} onChange={(event) => setResolution(event.target.value)} />
          <TextField label="Restoration summary" value={restoration} onChange={(event) => setRestoration(event.target.value)} multiline minRows={2} />
          <Button variant="contained" color="success" onClick={() => void run.mutate(() => api.post(`/major-incidents/${id}/resolve`, { version: record.version, resolutionCode: resolution || "RESTORED", resolutionNotes: restoration || "Service restored", restorationSummary: restoration || "Service restored and validated" }))}>Confirm restoration</Button>
          <Button onClick={() => comment.trim() && void run.mutate(() => api.post(`/major-incidents/${id}/reopen`, { version: record.version, comment }))}>Reopen</Button>
        </Paper>
        <Paper sx={{ p: 2, display: "grid", gap: 1 }}>
          <Typography variant="h6">Post-incident review</Typography>
          <Info label="PIR status" value={record.pirStatus} />
          <TextField label="Root cause" value={rootCause} onChange={(event) => setRootCause(event.target.value)} />
          <TextField label="Corrective action" value={actionText} onChange={(event) => setActionText(event.target.value)} />
          <Button onClick={() => void run.mutate(() => api.post(`/major-incidents/${id}/pir`, { status: "IN_PROGRESS", rootCause, whatHappened: record.description, lessonsLearned: rootCause, actions: actionText ? [{ description: actionText, actionType: "CORRECTIVE", priority: "P2" }] : [] }))}>Save PIR</Button>
          <Button onClick={() => void run.mutate(() => api.post(`/major-incidents/${id}/pir`, { status: "APPROVED", rootCause: rootCause || record.pir?.rootCause || "Documented during review" }))}>Approve PIR</Button>
          {record.actions.map((action) => <Typography key={action.id} variant="body2">{action.number} · {action.actionType} · {action.status} · {action.description}</Typography>)}
        </Paper>
      </Box>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Correlation recommendations</Typography>
        {correlations.data?.map((item) => (
          <Box key={item.id} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <Typography component={RouterLink} to={`/major-incidents/${item.id}`}>{item.majorIncidentNumber}</Typography>
            <Typography variant="body2">{item.reasons.join(", ")}</Typography>
            <Button size="small" onClick={() => void run.mutate(() => api.patch(`/major-incidents/${id}`, { version: record.version, parentMajorIncidentId: item.id }))}>Set as parent</Button>
          </Box>
        ))}
        {record.parent && <Typography>Parent {record.parent.majorIncidentNumber} is kept alongside this record.</Typography>}
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Audit history</Typography>
        {record.history.map((item) => <Typography key={item.id} variant="body2">{formatDateTime(item.changedAt)} · {item.changedBy?.name} · {item.fieldName} {item.oldValue ?? "—"} → {item.newValue ?? "—"} {item.comment ?? ""}</Typography>)}
        <Typography variant="body2" sx={{ mt: 1 }}>Created by {record.createdBy?.name} on {formatDateTime(record.createdAt)}. Updated by {record.updatedBy?.name} on {formatDateTime(record.updatedAt)}.</Typography>
      </Paper>
    </Box>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return <Typography variant="body2"><strong>{label}: </strong>{value || "—"}</Typography>;
}
