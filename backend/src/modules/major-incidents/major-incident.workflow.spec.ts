import { MajorIncidentState, MajorPirStatus } from "../../generated/prisma/client";
import { elapsedMinutes, transitionAllowed } from "./major-incident.workflow";

describe("major incident workflow", () => {
  it("allows the operational lifecycle and blocks an unapproved close", () => {
    expect(transitionAllowed(MajorIncidentState.DECLARED, MajorIncidentState.ACKNOWLEDGED, true, MajorPirStatus.NOT_STARTED)).toBe(true);
    expect(transitionAllowed(MajorIncidentState.MONITORING, MajorIncidentState.RESOLVED, true, MajorPirStatus.NOT_STARTED)).toBe(true);
    expect(transitionAllowed(MajorIncidentState.RESOLVED, MajorIncidentState.INVESTIGATING, true, MajorPirStatus.NOT_STARTED)).toBe(true);
    expect(transitionAllowed(MajorIncidentState.PENDING_PIR, MajorIncidentState.CLOSED, true, MajorPirStatus.IN_PROGRESS)).toBe(false);
    expect(transitionAllowed(MajorIncidentState.PENDING_PIR, MajorIncidentState.CLOSED, true, MajorPirStatus.APPROVED)).toBe(true);
    expect(transitionAllowed(MajorIncidentState.DECLARED, MajorIncidentState.RESOLVED, true, MajorPirStatus.NOT_STARTED)).toBe(false);
  });

  it("counts clock minutes and business minutes from configuration", () => {
    const start = new Date("2026-11-25T09:00:00.000Z");
    const end = new Date("2026-11-25T09:30:00.000Z");
    expect(elapsedMinutes(start, end, { useBusinessHours: false, startHour: 9, endHour: 17, days: [1, 2, 3, 4, 5], timeZone: "UTC" })).toBe(30);
    const weekend = elapsedMinutes(new Date("2026-11-28T10:00:00.000Z"), new Date("2026-11-28T11:00:00.000Z"), {
      useBusinessHours: true,
      startHour: 9,
      endHour: 17,
      days: [1, 2, 3, 4, 5],
      timeZone: "UTC",
    });
    expect(weekend).toBe(0);
  });
});
