import { expect, test } from "@playwright/test";

test("a P1 incident opens a major incident command center and a P2 incident appears in the list", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@itsm.local");
  await page.getByLabel("Password").fill("ChangeMe!Dev1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.getByRole("link", { name: "All Major Incidents" }).click();
  await expect(page.getByRole("heading", { name: "Major Incident Management" })).toBeVisible();

  await page.getByRole("link", { name: "All Incidents" }).click();
  await page.getByRole("button", { name: "Add Incident" }).click();
  const marker = `Major P1 ${Date.now()}`;
  await page.getByLabel("Short Description").fill(marker);
  await page.getByLabel("Detailed Description").fill("Payroll service is unavailable for the finance floor.");
  await page.getByLabel("Business Impact").click();
  await page.getByRole("option", { name: "High" }).click();
  await page.getByLabel("Urgency").click();
  await page.getByRole("option", { name: "High" }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByLabel("Ticket Number")).toHaveValue(/^INC\d{7}$/);
  await page.goto(page.url().replace(/\/edit$/, ""));
  await expect(page.getByRole("link", { name: /^MI\d{7}/ })).toBeVisible();
  await page.getByRole("link", { name: /^MI\d{7}/ }).click();
  await expect(page.getByRole("heading", { name: /^MI\d{7}$/ })).toBeVisible();
  await expect(page.getByText("Incident overview")).toBeVisible();

  const token = await page.evaluate(() => localStorage.getItem("itsm.token"));
  const created = await page.request.post("/api/v1/incidents", {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      shortDescription: `Major P2 ${Date.now()}`,
      description: "Identity sign-in is degraded for one region.",
      impact: "HIGH",
      urgency: "MEDIUM",
      severity: "HIGH",
    },
  });
  expect(created.ok()).toBeTruthy();
  const incident = await created.json() as { data: { id: string } };
  const detail = await page.request.get(`/api/v1/incidents/${incident.data.id}`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await detail.json() as { data: { majorIncident: { majorIncidentNumber: string } } };
  expect(body.data.majorIncident.majorIncidentNumber).toMatch(/^MI\d{7}$/);
  await page.getByRole("link", { name: "All Major Incidents" }).click();
  await expect(page.getByRole("link", { name: body.data.majorIncident.majorIncidentNumber })).toBeVisible();
});
