import { expect, test } from "@playwright/test";
import { getE2eEnv } from "../lib/env";
import { createInvitation, listInvitations, replaceInvitationLink, reviewRsvp, saveHostRsvp } from "../lib/rsvp";

async function invitation(seatAllowance = 2) {
  return createInvitation({ label: "Test group", seatAllowance });
}

test("public invitation hides private dietary notes and accepts a valid RSVP", async ({ request }) => {
  const created = await invitation();
  const response = await request.get(`/api/invitations/${created.token}`);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const initial = await response.json();
  expect(initial).toMatchObject({ seatAllowance: 2, status: "unanswered", attendees: [] });
  expect(JSON.stringify(initial)).not.toContain("private note");

  const saved = await request.post(`/api/invitations/${created.token}`, { data: {
    attendance: "dinner",
    attendees: [{ name: "A Guest", dietary: "restriction", note: "private note" }],
  } });
  expect(saved.status()).toBe(200);
  const body = await saved.json();
  expect(body).toMatchObject({ status: "pending", attendance: "dinner", attendees: [{ name: "A Guest", hasDietaryAnswer: true }] });
  expect(JSON.stringify(body)).not.toContain("private note");
});

test("invalid submissions return safe errors without changing the saved response", async ({ request }) => {
  const created = await invitation(2);
  const url = `/api/invitations/${created.token}`;
  const people = [{ name: "Alex Guest", dietary: "none" }, { name: "Jamie Guest", dietary: "none" }];
  const saved = await request.post(url, { data: { attendance: "dinner", attendees: people } });
  expect(saved.ok()).toBeTruthy();
  const savedResponse = await saved.json();

  const over = await request.post(url, { data: { attendance: "dinner", attendees: [...people, { name: "Third Guest", dietary: "none" }] } });
  expect(over.status()).toBe(400);
  expect(await over.json()).toEqual({ error: "This invitation allows up to 2 guests.", seatAllowance: 2 });
  const absent = await request.post(url, { data: { attendance: "dinner", attendees: [{ name: "One" }] } });
  expect(absent.status()).toBe(400);
  expect(await absent.json()).toEqual({ error: "Answer the dietary question for each dinner guest." });
  expect(await (await request.get(url)).json()).toEqual(savedResponse);
  const malformed = await request.post(url, { data: "{", headers: { "content-type": "application/json" } });
  expect(malformed.status()).toBe(400);
  expect(await malformed.json()).toEqual({ error: "Enter a valid RSVP." });
});

test("invalid, missing, and replaced tokens do not disclose event data", async ({ request }) => {
  for (const token of ["missing-token", "not-a-token"]) {
    const response = await request.get(`/api/invitations/${token}`);
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain("Sample Venue");
  }
  const created = await invitation();
  await request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Guest" }] } });
  const replacement = await replaceInvitationLink(created.id);
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);
  const staleWrite = await request.post(`/api/invitations/${created.token}`, { data: { attendance: "decline", attendees: [] } });
  expect(staleWrite.status()).toBe(404);
  const current = await request.get(`/api/invitations/${replacement}`);
  expect(current.status()).toBe(200);
  expect(current.headers()["cache-control"]).toContain("no-store");
  expect(await current.json()).toMatchObject({ status: "pending", attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Guest" }] });
});

test("a dinner guest can retain only their own saved dietary answer", async ({ request }) => {
  const created = await invitation();
  const url = `/api/invitations/${created.token}`;
  const first = await request.post(url, { data: { attendance: "dinner", attendees: [{ name: "Alex Guest", dietary: "restriction", note: "Nut allergy" }] } });
  expect(first.ok()).toBeTruthy();
  const { attendees: [alex] } = await first.json();

  const retained = await request.post(url, { data: { attendance: "both", ticketPurchase: "guest", attendees: [{ id: alex.id, name: "Alex Guest", dietary: "keep" }] } });
  expect(retained.ok()).toBeTruthy();
  expect(await retained.json()).toMatchObject({ attendees: [{ id: alex.id, name: "Alex Guest", hasDietaryAnswer: true }] });
  const changed = await request.post(url, { data: { attendance: "both", ticketPurchase: "guest", attendees: [{ id: alex.id, name: "Mia Guest", dietary: "keep" }] } });
  expect(changed.status()).toBe(400);
  expect(await (await request.get(url)).json()).toMatchObject({ attendance: "both", ticketPurchase: "guest", attendees: [{ name: "Alex Guest" }] });
});

test("saved dietary answers survive party-only attendance and remain host-only", async ({ request }) => {
  const created = await invitation(1);
  const url = `/api/invitations/${created.token}`;
  const first = await request.post(url, { data: { attendance: "dinner", attendees: [{ name: "Casey Guest", dietary: "restriction", note: "Sesame allergy" }] } });
  expect(first.ok()).toBeTruthy();
  const [{ id }] = (await first.json()).attendees;
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ id, name: "Casey Guest", dietary: "keep" }] }, created.editRevision + 1);
  await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });

  const partyOnly = await request.post(url, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ id, name: "Casey Guest" }] } });
  expect(partyOnly.ok()).toBeTruthy();
  expect(await partyOnly.json()).toMatchObject({ attendance: "party", ticketPurchase: "guest", attendees: [{ id, hasDietaryAnswer: true }] });
  expect(JSON.stringify(await partyOnly.json())).not.toContain("Sesame allergy");
  expect(await (await listInvitations()).find((item) => item.id === created.id)?.attendees).toMatchObject([{ dietary: "restriction", note: "Sesame allergy" }]);

  const dinner = await request.post(url, { data: {
    attendance: "both", ticketPurchase: "guest",
    attendees: [{ id, name: "Casey Guest", dietary: "keep" }],
  } });
  expect(dinner.ok()).toBeTruthy();
  expect(await dinner.json()).toMatchObject({ status: "confirmed", attendance: "both", ticketPurchase: "guest", attendees: [{ id, hasDietaryAnswer: true }] });
});

test("approval for a reviewed list is rejected after a guest changes names", async ({ request }) => {
  const created = await invitation();
  await request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Original guest" }] } });
  const reviewed = (await listInvitations()).find((item) => item.id === created.id)!;
  const [, approval] = await Promise.allSettled([
    request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Changed guest" }] } }),
    reviewRsvp(created.id, { decision: "approve", listVersion: reviewed.listVersion }),
  ]);
  if (approval.status === "rejected") expect(approval.reason).toMatchObject({ status: 409 });
  expect(await (await request.get(`/api/invitations/${created.token}`)).json()).toMatchObject({ status: "pending", attendees: [{ name: "Changed guest" }] });
});

test("guest responses are read only after the cutoff @closed", async ({ request }) => {
  test.skip(getE2eEnv().E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const created = await invitation();
  const url = `/api/invitations/${created.token}`;
  const read = await request.get(url);
  expect(read.status()).toBe(200);
  expect(await read.json()).toMatchObject({ canEdit: false });
  const write = await request.post(url, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Late guest" }] } });
  expect(write.status()).toBe(403);
  expect(await write.json()).toMatchObject({
    error: "The RSVP deadline has passed.",
    invitation: { status: "unanswered", canEdit: false, attendees: [] },
  });
});

test("after-party ticket choices are required, persisted, host-visible, and cleared for dinner or decline", async ({ request }) => {
  const created = await invitation();
  const url = `/api/invitations/${created.token}`;
  const attendees = [{ name: "Ticket Guest", dietary: "none" }];
  for (const attendance of ["party", "both"]) {
    for (const ticketPurchase of [undefined, null, "invalid"]) {
      const invalid = await request.post(url, { data: { attendance, attendees, ticketPurchase } });
      expect(invalid.status()).toBe(400);
    }
  }
  for (const ticketPurchase of ["guest", "host"]) {
    const saved = await request.post(url, { data: { attendance: "both", attendees, ticketPurchase } });
    expect(saved.ok()).toBeTruthy();
    expect(await (await request.get(url)).json()).toMatchObject({ ticketPurchase });
    expect((await listInvitations()).find((item) => item.id === created.id)).toMatchObject({ ticketPurchase });
  }
  const dinner = await request.post(url, { data: { attendance: "dinner", attendees, ticketPurchase: "host" } });
  expect(await dinner.json()).toMatchObject({ ticketPurchase: null });
  await request.post(url, { data: { attendance: "party", attendees, ticketPurchase: "host" } });
  const declined = await request.post(url, { data: { attendance: "decline", attendees: [] } });
  expect(await declined.json()).toMatchObject({ ticketPurchase: null });
});
