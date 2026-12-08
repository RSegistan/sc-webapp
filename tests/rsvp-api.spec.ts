import { expect, test } from "@playwright/test";
import { createInvitation, listInvitations, replaceInvitationLink, reviewRsvp } from "../lib/rsvp";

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
  const created = await invitation(1);
  const url = `/api/invitations/${created.token}`;
  const over = await request.post(url, { data: { attendance: "dinner", attendees: [{ name: "One", dietary: "none" }, { name: "Two", dietary: "none" }] } });
  expect(over.status()).toBe(400);
  expect(await over.json()).toEqual({ error: "This invitation allows up to 1 guest." });
  const absent = await request.post(url, { data: { attendance: "dinner", attendees: [{ name: "One" }] } });
  expect(absent.status()).toBe(400);
  expect(await absent.json()).toEqual({ error: "Answer the dietary question for each dinner guest." });
  expect(await (await request.get(url)).json()).toMatchObject({ status: "unanswered", attendees: [] });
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
  await request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", attendees: [{ name: "Guest" }] } });
  const replacement = await replaceInvitationLink(created.id);
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);
  expect((await request.get(`/api/invitations/${replacement}`)).status()).toBe(200);
  expect((await request.get(`/api/invitations/${replacement}`)).headers()["cache-control"]).toContain("no-store");
});

test("approval for a reviewed list is rejected after a guest changes names", async ({ request }) => {
  const created = await invitation();
  await request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", attendees: [{ name: "Original guest" }] } });
  const reviewed = (await listInvitations()).find((item) => item.id === created.id)!;
  const [, approval] = await Promise.allSettled([
    request.post(`/api/invitations/${created.token}`, { data: { attendance: "party", attendees: [{ name: "Changed guest" }] } }),
    reviewRsvp(created.id, { decision: "approve", listVersion: reviewed.listVersion }),
  ]);
  if (approval.status === "rejected") expect(approval.reason).toMatchObject({ status: 409 });
  expect(await (await request.get(`/api/invitations/${created.token}`)).json()).toMatchObject({ status: "pending", attendees: [{ name: "Changed guest" }] });
});

test("guest responses are read only after the cutoff @closed", async ({ request }) => {
  test.skip(process.env.E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const created = await invitation();
  const url = `/api/invitations/${created.token}`;
  const read = await request.get(url);
  expect(read.status()).toBe(200);
  expect(await read.json()).toMatchObject({ canEdit: false });
  const write = await request.post(url, { data: { attendance: "party", attendees: [{ name: "Late guest" }] } });
  expect(write.status()).toBe(403);
  expect(await write.json()).toEqual({ error: "The RSVP deadline has passed." });
});
