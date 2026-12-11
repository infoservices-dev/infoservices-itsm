import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

const password = "ChangeMe!Dev1";

describe("major incident API", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin = "";
  let readonlyToken = "";

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    admin = await login("admin@itsm.local");
    readonlyToken = await login("jamie.cole@itsm.local");
  });

  afterAll(async () => {
    await app.close();
  });

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });
    expect(response.status).toBe(201);
    return response.body.data.accessToken as string;
  }

  function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  async function createIncident(impact: string, urgency: string, marker: string) {
    const response = await request(app.getHttpServer()).post("/api/v1/incidents").set(auth(admin)).send({
      shortDescription: marker,
      description: `${marker} needs a reliable major incident link.`,
      impact,
      urgency,
      severity: "HIGH",
      impactedUsers: 12,
      affectedLocation: "HQ",
    });
    expect(response.status).toBe(201);
    return response.body.data as { id: string; ticketNumber: string; priority: string; version: number };
  }

  async function majorFor(incidentId: string) {
    return prisma.majorIncident.findUnique({ where: { sourceIncidentId: incidentId } });
  }

  it("creates one major incident for a new P1 and a new P2, and none for P3 or P4", async () => {
    const p1 = await createIncident("HIGH", "HIGH", `P1 auto ${Date.now()}`);
    const p2 = await createIncident("HIGH", "MEDIUM", `P2 auto ${Date.now()}`);
    const p3 = await createIncident("LOW", "HIGH", `P3 skip ${Date.now()}`);
    const p4 = await createIncident("LOW", "LOW", `P4 skip ${Date.now()}`);
    const major1 = await majorFor(p1.id);
    const major2 = await majorFor(p2.id);
    expect(p1.priority).toBe("P1");
    expect(major1?.majorIncidentNumber).toMatch(/^MI\d{7}$/);
    expect(major1?.declarationType).toBe("AUTOMATIC_P1");
    expect(major1?.sourceIncidentId).toBe(p1.id);
    expect(major2?.declarationType).toBe("AUTOMATIC_P2");
    expect(await majorFor(p3.id)).toBeNull();
    expect(await majorFor(p4.id)).toBeNull();
    const again = await request(app.getHttpServer()).patch(`/api/v1/incidents/${p1.id}`).set(auth(admin)).send({
      version: p1.version,
      description: "Repeat update must not create a second major incident.",
    });
    expect(again.status).toBe(200);
    expect(await prisma.majorIncident.count({ where: { sourceIncidentId: p1.id } })).toBe(1);
  });

  it("declares a major incident when a P3 or P4 incident is upgraded and keeps it after downgrade", async () => {
    const incident = await createIncident("MEDIUM", "MEDIUM", `Upgrade ${Date.now()}`);
    expect(incident.priority).toBe("P3");
    expect(await majorFor(incident.id)).toBeNull();
    const upgraded = await request(app.getHttpServer()).patch(`/api/v1/incidents/${incident.id}`).set(auth(admin)).send({
      version: incident.version,
      impact: "MEDIUM",
      urgency: "HIGH",
    });
    expect(upgraded.status).toBe(200);
    expect(upgraded.body.data.priority).toBe("P2");
    const major = await majorFor(incident.id);
    expect(major?.triggerEvent).toBe("UPGRADED");
    const downgraded = await request(app.getHttpServer()).patch(`/api/v1/incidents/${incident.id}`).set(auth(admin)).send({
      version: upgraded.body.data.version,
      impact: "LOW",
      urgency: "LOW",
    });
    expect(downgraded.status).toBe(200);
    const reviewed = await majorFor(incident.id);
    expect(reviewed?.id).toBe(major?.id);
    expect(reviewed?.reviewRequired).toBe(true);
  });

  it("retries a failed outbox event and keeps major incident numbers unique", async () => {
    const incident = await createIncident("LOW", "LOW", `Retry ${Date.now()}`);
    const outbox = await prisma.majorIncidentOutbox.create({ data: { incidentId: incident.id, trigger: "SIMULATED_FAILURE", status: "PENDING" } });
    const first = await request(app.getHttpServer()).post("/api/v1/major-incidents/outbox/retry").set(auth(admin));
    expect(first.status).toBe(201);
    expect(first.body.data.find((row: { id: string }) => row.id === outbox.id).status).toBe("FAILED");
    const second = await request(app.getHttpServer()).post("/api/v1/major-incidents/outbox/retry").set(auth(admin));
    expect(second.body.data.find((row: { id: string }) => row.id === outbox.id).status).toBe("PROCESSED");
    expect(await majorFor(incident.id)).toBeNull();
    const numbers = await prisma.majorIncident.findMany({ select: { majorIncidentNumber: true } });
    expect(new Set(numbers.map((row) => row.majorIncidentNumber)).size).toBe(numbers.length);
  });

  it("runs commander assignment, lifecycle, restoration, PIR, and rejects a read-only mutation", async () => {
    const incident = await createIncident("HIGH", "HIGH", `Lifecycle ${Date.now()}`);
    const major = await majorFor(incident.id);
    expect(major).toBeTruthy();
    const denied = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/acknowledge`).set(auth(readonlyToken)).send({ version: major!.version });
    expect(denied.status).toBe(403);
    const commander = await prisma.user.findUnique({ where: { email: "rowan.ellis@itsm.local" } });
    let version = major!.version;
    const assigned = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/assign-commander`).set(auth(admin)).send({ version, incidentCommanderId: commander!.id });
    expect(assigned.status).toBe(201);
    version = assigned.body.data.version;
    const acknowledged = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/acknowledge`).set(auth(admin)).send({ version });
    expect(acknowledged.status).toBe(201);
    version = acknowledged.body.data.acknowledgedAt ? acknowledged.body.data.version : version;
    const investigating = await request(app.getHttpServer()).patch(`/api/v1/major-incidents/${major!.id}/state`).set(auth(admin)).send({ version, state: "INVESTIGATING", comment: "Bridge is open" });
    expect(investigating.status).toBe(200);
    version = investigating.body.data.version;
    const mitigating = await request(app.getHttpServer()).patch(`/api/v1/major-incidents/${major!.id}/state`).set(auth(admin)).send({ version, state: "MITIGATING" });
    expect(mitigating.status).toBe(200);
    version = mitigating.body.data.version;
    const monitoring = await request(app.getHttpServer()).patch(`/api/v1/major-incidents/${major!.id}/state`).set(auth(admin)).send({ version, state: "MONITORING" });
    expect(monitoring.status).toBe(200);
    version = monitoring.body.data.version;
    const note = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/notes`).set(auth(admin)).send({ visibility: "INTERNAL", content: "Internal war-room note" });
    expect(note.status).toBe(201);
    const stakeholderView = await request(app.getHttpServer()).get(`/api/v1/major-incidents/${major!.id}/notes`).set(auth(readonlyToken));
    expect(stakeholderView.body.data.some((item: { content: string }) => item.content === "Internal war-room note")).toBe(false);
    const communication = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/communications`).set(auth(admin)).send({ templateKey: "INVESTIGATION", recipientGroup: "Stakeholders", message: "Investigation is underway." });
    expect(communication.status).toBe(201);
    const resolved = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/resolve`).set(auth(admin)).send({
      version,
      resolutionCode: "RESTORED",
      resolutionNotes: "Service restored after failover.",
      restorationSummary: "Payments recovered and were validated.",
    });
    expect(resolved.status).toBe(201);
    const linkedNote = await prisma.incidentNote.findFirst({ where: { incidentId: incident.id, content: { contains: major!.majorIncidentNumber } } });
    expect(linkedNote).toBeTruthy();
    expect((await prisma.incident.findUnique({ where: { id: incident.id } }))?.status).not.toBe("CLOSED");
    const reopened = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/reopen`).set(auth(admin)).send({ version: resolved.body.data.version, comment: "Degradation returned on the same service." });
    expect(reopened.status).toBe(201);
    const illegal = await request(app.getHttpServer()).patch(`/api/v1/major-incidents/${major!.id}/state`).set(auth(admin)).send({ version: reopened.body.data.version, state: "CLOSED" });
    expect(illegal.status).toBe(400);
    const pir = await request(app.getHttpServer()).post(`/api/v1/major-incidents/${major!.id}/pir`).set(auth(admin)).send({
      status: "APPROVED",
      rootCause: "Failed database primary",
      lessonsLearned: "Add a failover drill.",
      actions: [{ description: "Schedule a failover test", actionType: "PREVENTIVE", priority: "P2" }],
    });
    expect(pir.status).toBe(201);
    expect(pir.body.data.actions.length).toBeGreaterThan(0);
    const history = await request(app.getHttpServer()).get(`/api/v1/major-incidents/${major!.id}/history`).set(auth(admin));
    expect(history.body.data.length).toBeGreaterThan(1);
    const summary = await request(app.getHttpServer()).get("/api/v1/major-incidents/summary").set(auth(admin));
    expect(summary.body.data.cards.total).toBeGreaterThan(0);
  });
});
