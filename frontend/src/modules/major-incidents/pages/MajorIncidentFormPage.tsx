import { Box, Button, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useNotify } from "../../../app/notify";
import { api, errorMessage } from "../../../shared/services/api";
import { formatDateTime } from "../../../shared/utilities/format";
import { label, priorityLabels } from "../../../shared/utilities/labels";
import type { MajorIncidentDetail } from "../types";

export function MajorIncidentFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const notify = useNotify();
  const existing = useQuery({
    queryKey: ["major-incident", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<{ data: MajorIncidentDetail }>(`/major-incidents/${id}`)).data.data,
  });
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [declarationReason, setDeclarationReason] = useState("");
  const [sourceIncidentId, setSourceIncidentId] = useState("");
  const [priority, setPriority] = useState("P2");
  const [businessImpact, setBusinessImpact] = useState("");
  const [technicalImpact, setTechnicalImpact] = useState("");
  const [customerImpact, setCustomerImpact] = useState("");
  const [impactedUsers, setImpactedUsers] = useState("0");
  const [affectedLocations, setAffectedLocations] = useState("");
  const [communicationPlan, setCommunicationPlan] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [workaround, setWorkaround] = useState("");

  useEffect(() => {
    if (!existing.data) return;
    setShortDescription(existing.data.shortDescription);
    setDescription(existing.data.description);
    setDeclarationReason(existing.data.declarationReason);
    setPriority(existing.data.priority);
    setBusinessImpact(existing.data.businessImpact ?? "");
    setTechnicalImpact(existing.data.technicalImpact ?? "");
    setCustomerImpact(existing.data.customerImpact ?? "");
    setImpactedUsers(String(existing.data.impactedUsers));
    setAffectedLocations(existing.data.affectedLocations ?? "");
    setCommunicationPlan(existing.data.communicationPlan ?? "");
    setSymptoms(existing.data.symptoms ?? "");
    setWorkaround(existing.data.workaround ?? "");
  }, [existing.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (id && existing.data) {
        return (await api.patch<{ data: MajorIncidentDetail }>(`/major-incidents/${id}`, {
          version: existing.data.version,
          shortDescription,
          description,
          priority,
          businessImpact,
          technicalImpact,
          customerImpact,
          impactedUsers: Number(impactedUsers),
          affectedLocations,
          communicationPlan,
          symptoms,
          workaround,
          reviewJustification: priority === "P3" || priority === "P4" ? declarationReason : undefined,
        })).data.data;
      }
      return (await api.post<{ data: MajorIncidentDetail }>("/major-incidents", {
        shortDescription,
        description,
        declarationReason,
        sourceIncidentId: sourceIncidentId || undefined,
        priority,
        businessImpact,
        impactedUsers: Number(impactedUsers),
        affectedLocations,
        declarationType: "MANUAL",
      })).data.data;
    },
    onSuccess: (record) => {
      notify("Major incident saved.");
      navigate(`/major-incidents/${record.id}`);
    },
    onError: (error) => notify(errorMessage(error), "error"),
  });

  const record = existing.data;
  return (
    <Box component="form" sx={{ display: "grid", gap: 2 }} onSubmit={(event) => { event.preventDefault(); void save.mutate(); }}>
      <Typography variant="h4">{id ? "Edit major incident" : "Declare major incident"}</Typography>
      <Paper sx={{ p: 2, display: "grid", gap: 1.5 }}>
        <Typography variant="h6">Major incident information</Typography>
        <TextField label="Major incident number" value={record?.majorIncidentNumber ?? "Assigned when you save"} slotProps={{ input: { readOnly: true } }} />
        <TextField label="Short description" required value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} />
        <TextField label="Detailed description" required multiline minRows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
        {!id && <TextField label="Source incident id" value={sourceIncidentId} onChange={(event) => setSourceIncidentId(event.target.value)} />}
        <TextField select label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
          {["P1", "P2", "P3", "P4", "P5"].map((item) => <MenuItem key={item} value={item}>{label(priorityLabels, item)}</MenuItem>)}
        </TextField>
        <TextField label="Declaration reason" required value={declarationReason} onChange={(event) => setDeclarationReason(event.target.value)} helperText="Required for a manual declaration and for reclassification below P2." />
        <TextField label="Declaration type" value={record?.declarationType ?? "MANUAL"} slotProps={{ input: { readOnly: true } }} />
        <TextField label="Declared by" value={record?.declaredBy?.name ?? "Assigned when you save"} slotProps={{ input: { readOnly: true } }} />
        <TextField label="Declared on" value={formatDateTime(record?.declaredAt)} slotProps={{ input: { readOnly: true } }} />
        <TextField label="State" value={record?.state ?? "DECLARED"} slotProps={{ input: { readOnly: true } }} />
      </Paper>
      <Paper sx={{ p: 2, display: "grid", gap: 1.5 }}>
        <Typography variant="h6">Business impact assessment</Typography>
        <TextField label="Business impact" value={businessImpact} onChange={(event) => setBusinessImpact(event.target.value)} />
        <TextField label="Technical impact" value={technicalImpact} onChange={(event) => setTechnicalImpact(event.target.value)} />
        <TextField label="Customer impact" value={customerImpact} onChange={(event) => setCustomerImpact(event.target.value)} />
        <TextField label="Impacted users" type="number" value={impactedUsers} onChange={(event) => setImpactedUsers(event.target.value)} />
        <TextField label="Affected locations" value={affectedLocations} onChange={(event) => setAffectedLocations(event.target.value)} />
        <TextField label="Affected services" value={record?.affectedServices ?? ""} slotProps={{ input: { readOnly: true } }} />
      </Paper>
      <Paper sx={{ p: 2, display: "grid", gap: 1.5 }}>
        <Typography variant="h6">Communication and investigation</Typography>
        <TextField label="Communication plan" value={communicationPlan} onChange={(event) => setCommunicationPlan(event.target.value)} />
        <TextField label="Symptoms" value={symptoms} onChange={(event) => setSymptoms(event.target.value)} />
        <TextField label="Workaround" value={workaround} onChange={(event) => setWorkaround(event.target.value)} />
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Audit</Typography>
        <Typography variant="body2">Created by {record?.createdBy?.name ?? "—"} on {formatDateTime(record?.createdAt)}. Updated by {record?.updatedBy?.name ?? "—"} on {formatDateTime(record?.updatedAt)}.</Typography>
      </Paper>
      <Box sx={{ display: "flex", gap: 1 }}>
        <Button type="submit" variant="contained" disabled={save.isPending}>Save</Button>
        <Button onClick={() => navigate("/major-incidents")}>Cancel</Button>
      </Box>
    </Box>
  );
}
