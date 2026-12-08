import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { getDb } from "../lib/db";
import { rateLimit } from "../lib/db/auth-schema";
import { getE2eEnv } from "../lib/env";
import { createInvitation, reviewRsvp, saveHostRsvp } from "../lib/rsvp";
import type { HostInvitation } from "../lib/rsvp-contract";

const env = getE2eEnv();

// This file signs in more than the 10-per-minute sign-in limit allows; reset it so production keeps the limit.
test.beforeEach(async () => { await getDb().delete(rateLimit); });

async function signInRequest(request: APIRequestContext, cohost = false) {
  const response = await request.post("/api/auth/sign-in/username", {
    data: {
      username: cohost ? env.E2E_COHOST_USERNAME : env.HOST_USERNAME,
      password: cohost ? env.E2E_COHOST_PASSWORD : env.HOST_PASSWORD,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function signInPage(page: Page, cohost = false) {
  await page.goto("/host/sign-in");
  await page.getByLabel("Username").fill(cohost ? env.E2E_COHOST_USERNAME : env.HOST_USERNAME);
  await page.getByLabel("Password").fill(cohost ? env.E2E_COHOST_PASSWORD : env.HOST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);
}

async function current(request: APIRequestContext, id: string): Promise<HostInvitation> {
  return (await (await request.get("/host/api")).json()).find((item: HostInvitation) => item.id === id);
}

function update(request: APIRequestContext, invitation: HostInvitation, seatAllowance: unknown) {
  return request.post("/host/api", {
    data: {
      action: "set-seat-allowance",
      id: invitation.id,
      editRevision: invitation.editRevision,
      seatAllowance,
    },
  });
}

test("allowance-only saves preserve confirmed guests, private link and review version", async ({ request }) => {
  await signInRequest(request);
  const created = await createInvitation({ label: "Allowance preservation", seatAllowance: 4 });
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [
    { name: "Alex", dietary: "restriction", note: "Peanuts" }, { name: "Sam", dietary: "none" },
  ] }, 0);
  await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
  const before = await current(request, created.id);
  expect((await update(request, before, 5)).status()).toBe(200);
  expect(await current(request, created.id)).toEqual({ ...before, seatAllowance: 5, editRevision: before.editRevision + 1 });
  expect(await (await request.get(`/api/invitations/${created.token}`)).json()).toMatchObject({ seatAllowance: 5, status: "confirmed" });
});

test("allowances reject invalid integers without changing the invitation", async ({ request }) => {
  await signInRequest(request);
  const created = await createInvitation({ label: "Allowance bounds", seatAllowance: 4 });
  for (const value of [0, -1, 1.5, 2_147_483_648, "2", null]) {
    expect((await update(request, created, value)).status()).toBe(400);
    expect(await current(request, created.id)).toEqual(created);
  }
  expect((await update(request, created, 2_147_483_647)).status()).toBe(200);
  const latest = await current(request, created.id);
  expect((await update(request, latest, 1)).status()).toBe(200);
});

test("pending and confirmed headcounts must be reduced through RSVP editing first", async ({ request }) => {
  await signInRequest(request);
  for (const confirmed of [false, true]) {
    const created = await createInvitation({ label: "Headcount guard", seatAllowance: 4 });
    const people = ["Alex", "Sam", "Chris"].map(name => ({ name, dietary: "none" }));
    await saveHostRsvp(created.id, { attendance: "dinner", attendees: people }, 0);
    if (confirmed) await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
    const before = await current(request, created.id);
    const rejected = await update(request, before, 2);
    expect(rejected.status()).toBe(400);
    expect((await rejected.json()).error).toContain("Edit the RSVP first");
    expect(await current(request, created.id)).toEqual(before);
    await saveHostRsvp(created.id, { attendance: "dinner", attendees: people.slice(0, 2) }, before.editRevision);
    expect((await update(request, await current(request, created.id), 2)).status()).toBe(200);
  }
});

test("concurrent hosts cannot overwrite an allowance from the same revision", async ({ request }) => {
  await signInRequest(request);
  const created = await createInvitation({ label: "Concurrent hosts", seatAllowance: 4 });
  const responses = await Promise.all([update(request, created, 2), update(request, created, 5)]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 409]);
  const winner = responses[0].ok() ? 2 : 5;
  expect(await current(request, created.id)).toEqual({ ...created, seatAllowance: winner, editRevision: 1 });
  const conflict = responses.find(response => response.status() === 409)!;
  expect((await conflict.json()).error).toContain("Review the latest state");
});

test("host card supports keyboard Save and Cancel without changing catering or sending a notification", async ({ page }) => {
  const created = await createInvitation({ label: "Card allowance", seatAllowance: 4 });
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ name: "Card guest", dietary: "none" }] }, 0);
  await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
  await signInPage(page);
  const card = page.locator("article").filter({ hasText: created.label });
  const summary = await page.locator(".dashboard-summary").innerText();
  const before = await current(page.request, created.id);
  const writes: string[] = [];
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  await card.getByRole("button", { name: "Edit seat allowance" }).press("Enter");
  const field = card.getByRole("spinbutton", { name: "Seat allowance", exact: true });
  await expect(field).toHaveValue("4");
  await field.fill("2");
  await card.getByRole("button", { name: "Cancel", exact: true }).press("Enter");
  await expect(field).not.toBeVisible();
  expect(await current(page.request, created.id)).toEqual(before);
  expect(writes).toEqual([]);
  await card.getByRole("button", { name: "Edit seat allowance" }).click();
  await field.fill("5");
  await field.press("Enter");
  await expect(card).toContainText("5 seats");
  await expect(field).not.toBeVisible();
  expect(await current(page.request, created.id)).toEqual({ ...before, seatAllowance: 5, editRevision: before.editRevision + 1 });
  expect(await page.locator(".dashboard-summary").innerText()).toBe(summary);
  expect(writes).toHaveLength(1);
  expect(writes[0]).toContain("/host/api");
});

for (const actor of ["guest", "host"] as const) {
  test(`allowance reductions coordinate with ${actor} RSVP writes in either order and concurrently`, async ({ request }) => {
    await signInRequest(request);
    for (const order of ["allowance-first", "rsvp-first", "concurrent", "concurrent", "concurrent"]) {
      const created = await createInvitation({ label: `${actor} race ${order}`, seatAllowance: 4 });
      const input = { attendance: "dinner", attendees: ["Alex", "Sam", "Chris"].map(name => ({ name, dietary: "none" })) };
      const save = () => actor === "guest"
        ? request.post(`/api/invitations/${created.token}`, { data: input })
        : request.post("/host/api", { data: { action: "save", id: created.id, editRevision: 0, input } });
      let allowance, rsvp;
      if (order === "allowance-first") {
        allowance = await update(request, created, 2);
        rsvp = await save();
      } else if (order === "rsvp-first") {
        rsvp = await save();
        allowance = await update(request, created, 2);
      } else {
        [allowance, rsvp] = await Promise.all([update(request, created, 2), save()]);
      }
      expect([allowance.ok(), rsvp.ok()].filter(Boolean)).toHaveLength(1);
      const stored = await current(request, created.id);
      if (allowance.ok()) {
        expect(rsvp.status()).toBe(actor === "guest" ? 400 : 409);
        expect(stored).toEqual({ ...created, seatAllowance: 2, editRevision: 1 });
      } else {
        expect(allowance.status()).toBe(409);
        expect(stored).toMatchObject({ seatAllowance: 4, editRevision: 1, status: "pending", attendees: [{ name: "Alex" }, { name: "Sam" }, { name: "Chris" }] });
      }
    }
  });
}

test("allowance action requires authorization and a valid current revision", async ({ request }) => {
  const created = await createInvitation({ label: "Protected allowance", seatAllowance: 4 });
  expect((await update(request, created, 2)).status()).toBe(401);
  await signInRequest(request);
  for (const editRevision of [undefined, null, "0", -1, 0.5, 1]) {
    const response = await request.post("/host/api", { data: { action: "set-seat-allowance", id: created.id, seatAllowance: 2, editRevision } });
    expect(response.status()).toBe(409);
    expect(await current(request, created.id)).toEqual(created);
  }
  const foreign = await request.post("/host/api", { headers: { origin: "https://attacker.example" }, data: { action: "set-seat-allowance", id: created.id, seatAllowance: 2, editRevision: 0 } });
  expect(foreign.status()).toBe(403);
  const missing = await update(request, { ...created, id: "00000000-0000-4000-8000-000000000000" }, 2);
  expect(missing.status()).toBe(404);
  await saveHostRsvp(created.id, { attendance: "decline", attendees: [] }, 0);
  const declined = await current(request, created.id);
  expect((await update(request, declined, 1)).status()).toBe(200);
  expect(await current(request, created.id)).toEqual({ ...declined, seatAllowance: 1, editRevision: 2 });
});

test("stale allowance editor reloads the newer RSVP and requires review before another save", async ({ page }) => {
  const created = await createInvitation({ label: "Stale allowance card", seatAllowance: 4 });
  await signInPage(page);
  const card = page.locator("article").filter({ hasText: created.label });
  await card.getByRole("button", { name: "Edit seat allowance" }).click();
  await card.getByLabel("Seat allowance", { exact: true }).fill("2");
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ name: "New guest", dietary: "none" }] }, 0);
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Review the latest state");
  await expect(card).toContainText("New guest");
  await expect(card.getByLabel("Seat allowance", { exact: true })).not.toBeVisible();
  await card.getByRole("button", { name: "Edit seat allowance" }).click();
  const field = card.getByLabel("Seat allowance", { exact: true });
  await expect(field).toHaveValue("4");
  await field.fill("");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  expect((await current(page.request, created.id)).seatAllowance).toBe(4);
  await field.fill("2");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card).toContainText("2 seats");
});

test("co-host can change allowance after the deadline without reopening guest editing @closed", async ({ page }) => {
  test.skip(env.E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const created = await createInvitation({ label: "Late allowance", seatAllowance: 4 });
  await signInPage(page, true);
  const card = page.locator("article").filter({ hasText: created.label });
  await card.getByRole("button", { name: "Edit seat allowance" }).click();
  await card.getByLabel("Seat allowance", { exact: true }).fill("2");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card).toContainText("2 seats");
  await page.goto(`/i/${created.token}`);
  expect(await (await page.request.get(`/api/invitations/${created.token}`)).json()).toMatchObject({ seatAllowance: 2, canEdit: false });
  const rejected = await page.request.post(`/api/invitations/${created.token}`, { data: { attendance: "dinner", attendees: [{ name: "Late guest", dietary: "none" }] } });
  expect(rejected.status()).toBe(403);
  expect((await current(page.request, created.id)).attendees).toEqual([]);
});

test("an agent can find and change the allowance controls by their names", async ({ page }) => {
  const created = await createInvitation({ label: "Agent allowance", seatAllowance: 4 });
  await signInPage(page);
  const card = page.locator("article").filter({ hasText: created.label });
  await page.waitForFunction(() => typeof (window as unknown as { createUiAgent?: unknown }).createUiAgent === "function");
  await card.getByRole("button", { name: "Edit seat allowance" }).click();
  await expect(card.getByLabel("Seat allowance", { exact: true })).toBeVisible();
  const result = await page.evaluate(async () => {
    const createUiAgent = (window as unknown as {
      createUiAgent: () => {
        query: (input: { text: string }) => Promise<{ label?: string }[] | { error: string }>;
        act: (input: unknown) => Promise<{ ok: boolean; error?: { message: string } }>;
      };
    }).createUiAgent;
    const agent = createUiAgent();
    const labels = [];
    for (const text of ["Seat allowance", "Save", "Cancel"]) {
      const found = await agent.query({ text });
      if (Array.isArray(found)) labels.push(...found.map((entry) => entry.label));
    }
    const changed = await agent.act({ steps: [{ ref: "Seat allowance", action: "setValue", args: ["3"] }] });
    return { labels, changed };
  });
  expect(result.labels).toEqual(expect.arrayContaining(["Seat allowance", "Save", "Cancel"]));
  expect(result.changed.ok, result.changed.error?.message).toBe(true);
  await expect(card.getByLabel("Seat allowance", { exact: true })).toHaveValue("3");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card).toContainText("3 seats");
});

test("guest submission over a reduced allowance returns the current limit and leaves the stored RSVP unchanged", async ({ request }) => {
  await signInRequest(request);
  const created = await createInvitation({ label: "Reduced while open", seatAllowance: 4 });
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ name: "Alex", dietary: "none" }] }, 0);
  expect((await update(request, await current(request, created.id), 2)).status()).toBe(200);
  const before = await current(request, created.id);
  const names = ["Alex", "Sam", "Chris"];
  const rejected = await request.post(`/api/invitations/${created.token}`, {
    data: { attendance: "dinner", attendees: names.map(name => ({ name, dietary: "none" })) },
  });
  expect(rejected.status()).toBe(400);
  expect(await rejected.json()).toEqual({ error: "This invitation allows up to 2 guests.", seatAllowance: 2 });
  expect(await current(request, created.id)).toEqual(before);
  const corrected = await request.post(`/api/invitations/${created.token}`, {
    data: { attendance: "dinner", attendees: names.slice(0, 2).map(name => ({ name, dietary: "none" })) },
  });
  expect(corrected.status()).toBe(200);
  expect(await corrected.json()).toMatchObject({ seatAllowance: 2, attendees: [{ name: "Alex" }, { name: "Sam" }] });
});
