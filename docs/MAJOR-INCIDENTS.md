# Major Incident Management

Major Incident Management is a module in the existing ITSM application. It uses the same users, roles, groups, services, configuration items, incidents, changes, problems, notifications, and audit history.

## Automatic creation

Incident priority is calculated on the server from the priority matrix. After that calculation, the incident transaction calls the major incident engine.

The engine creates a major incident when:

- a new incident is P1 or P2
- an existing incident moves from P3 or P4 to P1 or P2

The source incident id is unique, so a retry or a repeated save returns the original major incident. Numbers come from `ticket_sequences` with prefix `MI` and look like `MI0001001`. The prefix and pad length are `major.prefix` and `major.padLength` in `app_settings`.

A downgrade does not delete the major incident. It sets `review_required` and records the reason. An Incident Manager can cancel it with a justification or reclassify it.

Creation, the source link, and the outbox row commit together. If processing fails, the incident save rolls back with it. `POST /api/v1/major-incidents/outbox/retry` processes rows left pending or failed.

## Lifecycle

`New → Declared → Acknowledged → Investigating → Mitigating → Monitoring → Resolved → Pending PIR → Closed`

Mitigation can return to investigation. Monitoring can return to investigation. A resolved major incident can return to investigation when the service degrades again. Active states can be cancelled by an Incident Manager with a justification. Closing a PIR-required record requires an approved PIR.

Resolving a major incident writes a resolution comment on the source incident and on associated incidents. It does not change their status.

## Response targets

P1 and P2 targets live in `major_incident_sla_targets`. The service reads those rows and the business-calendar settings (`major.useBusinessHours`, `major.businessStartHour`, `major.businessEndHour`, `major.businessDays`, `ui.timeZone`). Targets are not coded into the transition rules. The command center shows target, actual, remaining, and breach. The first warning or breach for a metric notifies Incident Managers once.

## Access

Backend checks run on every mutation. Administrators and Major Incident Managers manage every record, including commander assignment, cancellation, and reclassification. An Incident Commander manages the assigned record. Technical leads and support engineers update investigation and tasks. Communications coordinators publish stakeholder updates. PIR reviewers approve the review. Read-only users can view records and do not see internal war-room notes.
