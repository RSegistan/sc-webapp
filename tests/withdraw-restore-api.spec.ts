import { expect, test, type APIRequestContext } from "@playwright/test";
import { getDb } from "../lib/db";
import { rateLimit } from "../lib/db/auth-schema";
import { getE2eEnv } from "../lib/env";
import { createInvitation, reviewRsvp, saveHostRsvp } from "../lib/rsvp";
import type { HostInvitation, RsvpStatus } from "../lib/rsvp-contract";

const env = getE2eEnv();

test.beforeEach(async () => { await getDb().delete(rateLimit); });

async function signIn(request: APIRequestContext, cohost = false) {
  const response = await request.post("/api/auth/sign-in/username", {
    data: {
      username: cohost ? env.E2E_COHOST_USERNAME : env.HOST_USERNAME,
      password: cohost ? env.E2E_COHOST_PASSWORD : env.HOST_PASSWORD,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function liveList(request: APIRequestContext): Promise<HostInvitation[]> {
  return (await request.get("/host/api")).json();
}

async function withdrawnList(request: APIRequestContext): Promise<HostInvitation[]> {
  // `view=withdrawn` is withdrawn-only (not additive include of live + withdrawn).
  return (await request.get("/host/api?view=withdrawn")).json();
}

function withdraw(request: APIRequestContext, id: string) {
  return request.post("/host/api", { data: { action: "withdraw", id } });
}

function restore(request: APIRequestContext, id: string) {
  return request.post("/host/api", { data: { action: "restore", id } });
}

async function prepare(
  status: Exclude<RsvpStatus, "unanswered">,
  label: string,
): Promise<HostInvitation> {
  const created = await createInvitation({ label, seatAllowance: 2 });
  if (status === "declined") {
    await saveHostRsvp(created.id, { attendance: "decline", attendees: [] }, 0);
  } else {
    await saveHostRsvp(created.id, {
      attendance: "dinner",
      attendees: [{ name: "Alex", dietary: "restriction", note: "Peanuts" }],
    }, 0);
    if (status === "confirmed") await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
    if (status === "not-approved") await reviewRsvp(created.id, { decision: "reject", listVersion: 1 });
  }
  return created;
}

test("withdrawing an unanswered invitation blocks the private link", async ({ request }) => {
  await signIn(request);
  const created = await createInvitation({ label: "Withdraw unanswered", seatAllowance: 2 });
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(200);

  const response = await withdraw(request, created.id);
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });

  const guestGet = await request.get(`/api/invitations/${created.token}`);
  expect(guestGet.status()).toBe(404);
  expect(await guestGet.text()).not.toContain("Sample Venue");

  const guestPost = await request.post(`/api/invitations/${created.token}`, {
    data: { attendance: "dinner", attendees: [{ name: "Should Fail", dietary: "none" }] },
  });
  expect(guestPost.status()).toBe(404);
  expect(await guestPost.text()).not.toContain("Sample Venue");
});

for (const status of ["pending", "confirmed", "declined", "not-approved"] as const) {
  test(`hosts can withdraw a ${status} invitation without rewriting RSVP status`, async ({ request }) => {
    await signIn(request);
    const created = await prepare(status, `Withdraw ${status}`);
    const before = (await liveList(request)).find((item) => item.id === created.id)!;
    expect(before.status).toBe(status);

    expect((await withdraw(request, created.id)).status()).toBe(200);
    expect((await liveList(request)).find((item) => item.id === created.id)).toBeUndefined();
    const withdrawn = (await withdrawnList(request)).find((item) => item.id === created.id)!;
    expect(withdrawn).toMatchObject({
      status,
      attendance: before.attendance,
      attendees: before.attendees,
      token: created.token,
    });
    expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);
  });
}

test("default list omits withdrawn invitations and view=withdrawn returns only them", async ({ request }) => {
  await signIn(request);
  const live = await createInvitation({ label: "Stays live", seatAllowance: 1 });
  const retired = await createInvitation({ label: "Goes withdrawn", seatAllowance: 1 });
  expect((await withdraw(request, retired.id)).status()).toBe(200);

  const defaults = await liveList(request);
  expect(defaults.map((item) => item.id)).toContain(live.id);
  expect(defaults.map((item) => item.id)).not.toContain(retired.id);
  expect(defaults.find((item) => item.id === live.id)?.withdrawnAt).toBeNull();

  const history = await withdrawnList(request);
  expect(history.map((item) => item.id)).toContain(retired.id);
  expect(history.map((item) => item.id)).not.toContain(live.id);
  const withdrawn = history.find((item) => item.id === retired.id)!;
  expect(typeof withdrawn.withdrawnAt).toBe("string");
  expect(Number.isNaN(Date.parse(withdrawn.withdrawnAt!))).toBe(false);

  const badView = await request.get("/host/api?view=live-and-withdrawn");
  expect(badView.status()).toBe(400);
});

test("restore returns the same token and prior confirmed catering participation to the live list", async ({ request }) => {
  await signIn(request);
  const created = await prepare("confirmed", "Restore confirmed");
  const before = (await liveList(request)).find((item) => item.id === created.id)!;
  expect((await withdraw(request, created.id)).status()).toBe(200);
  expect((await liveList(request)).find((item) => item.id === created.id)).toBeUndefined();

  expect((await restore(request, created.id)).status()).toBe(200);
  const restored = (await liveList(request)).find((item) => item.id === created.id)!;
  expect(restored).toEqual(before);
  expect((await withdrawnList(request)).find((item) => item.id === created.id)).toBeUndefined();

  const guest = await request.get(`/api/invitations/${created.token}`);
  expect(guest.status()).toBe(200);
  expect(await guest.json()).toMatchObject({ status: "confirmed", attendance: "dinner", attendees: [{ name: "Alex" }] });
});

test("host mutations are rejected while withdrawn and replace-link works again after restore", async ({ request }) => {
  await signIn(request);
  const created = await prepare("pending", "Blocked while withdrawn");
  const pending = (await liveList(request)).find((item) => item.id === created.id)!;
  expect((await withdraw(request, created.id)).status()).toBe(200);

  for (const data of [
    { action: "replace-link", id: created.id },
    { action: "set-seat-allowance", id: created.id, seatAllowance: 3, editRevision: pending.editRevision },
    { action: "save", id: created.id, editRevision: pending.editRevision, input: { attendance: "decline", attendees: [] } },
    { action: "review", id: created.id, decision: "approve", listVersion: pending.listVersion },
  ]) {
    const response = await request.post("/host/api", { data });
    expect(response.status()).toBe(409);
    expect((await response.json()).error).toContain("withdrawn");
  }

  expect((await restore(request, created.id)).status()).toBe(200);
  const replaced = await request.post("/host/api", { data: { action: "replace-link", id: created.id } });
  expect(replaced.status()).toBe(200);
  const { token } = await replaced.json();
  expect(token).not.toBe(created.token);
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);
  expect((await request.get(`/api/invitations/${token}`)).status()).toBe(200);
});

test("an old rotated token stays unavailable after withdrawal", async ({ request }) => {
  await signIn(request);
  const created = await createInvitation({ label: "Rotated then withdrawn", seatAllowance: 1 });
  const oldToken = created.token;
  const replaced = await request.post("/host/api", { data: { action: "replace-link", id: created.id } });
  expect(replaced.status()).toBe(200);
  const { token: currentToken } = await replaced.json();
  expect((await withdraw(request, created.id)).status()).toBe(200);
  expect((await request.get(`/api/invitations/${oldToken}`)).status()).toBe(404);
  expect((await request.get(`/api/invitations/${currentToken}`)).status()).toBe(404);
});

test("withdraw and restore require authentication and fail safely for unknown ids", async ({ request }) => {
  const created = await createInvitation({ label: "Auth gated", seatAllowance: 1 });
  expect((await withdraw(request, created.id)).status()).toBe(401);
  expect((await restore(request, created.id)).status()).toBe(401);

  await signIn(request);
  const blocked = await request.post("/host/api", {
    headers: { origin: "https://attacker.example" },
    data: { action: "withdraw", id: created.id },
  });
  expect(blocked.status()).toBe(403);

  const missing = await withdraw(request, "00000000-0000-4000-8000-000000000000");
  expect(missing.status()).toBe(404);

  expect((await withdraw(request, created.id)).status()).toBe(200);
  const again = await withdraw(request, created.id);
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toContain("already withdrawn");

  const liveRestore = await restore(request, (await createInvitation({ label: "Still live", seatAllowance: 1 })).id);
  expect(liveRestore.status()).toBe(409);
  expect((await liveRestore.json()).error).toContain("not withdrawn");
});

test("co-hosts can withdraw and restore the same way as hosts", async ({ request }) => {
  await signIn(request, true);
  const created = await prepare("confirmed", "Cohost withdraw");
  expect((await withdraw(request, created.id)).status()).toBe(200);
  expect((await liveList(request)).find((item) => item.id === created.id)).toBeUndefined();
  expect((await restore(request, created.id)).status()).toBe(200);
  expect((await liveList(request)).find((item) => item.id === created.id)).toMatchObject({ status: "confirmed" });
});

test("withdraw and restore ignore the guest deadline", async ({ request }) => {
  test.skip(env.E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  await signIn(request);
  const created = await prepare("confirmed", "After deadline");
  expect((await withdraw(request, created.id)).status()).toBe(200);
  expect((await restore(request, created.id)).status()).toBe(200);
  expect((await liveList(request)).find((item) => item.id === created.id)).toMatchObject({ status: "confirmed" });
});

test("invalid withdraw and restore payloads leave invitation state unchanged", async ({ request }) => {
  await signIn(request);
  const created = await createInvitation({ label: "Bad payload", seatAllowance: 1 });
  for (const data of [
    { action: "withdraw" },
    { action: "withdraw", id: "not-a-uuid" },
    { action: "restore", id: "not-a-uuid" },
  ]) {
    expect((await request.post("/host/api", { data })).status()).toBe(400);
  }
  expect(await liveList(request).then((list) => list.find((item) => item.id === created.id))).toMatchObject({ id: created.id });
});

test("when withdraw commits first, guest submit fails as unavailable without writing", async ({ request }) => {
  await signIn(request);
  const created = await prepare("confirmed", "Withdraw wins first");
  const before = (await liveList(request)).find((item) => item.id === created.id)!;
  expect((await withdraw(request, created.id)).status()).toBe(200);

  const guestResult = await request.post(`/api/invitations/${created.token}`, {
    data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Too Late", dietary: "none" }] },
  });
  expect(guestResult.status()).toBe(404);
  expect(await guestResult.text()).not.toContain("Sample Venue");
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);

  expect((await restore(request, created.id)).status()).toBe(200);
  expect((await liveList(request)).find((item) => item.id === created.id)).toEqual(before);
});

test("concurrent withdraw and guest submit ends withdrawn with no successful guest write after withdrawal", async ({ request }) => {
  await signIn(request);
  const created = await prepare("confirmed", "Concurrent withdraw");
  const before = (await liveList(request)).find((item) => item.id === created.id)!;
  const [hostResult, guestResult] = await Promise.all([
    withdraw(request, created.id),
    request.post(`/api/invitations/${created.token}`, {
      data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Race", dietary: "none" }] },
    }),
  ]);
  expect(hostResult.status()).toBe(200);
  expect([200, 404]).toContain(guestResult.status());
  // Withdrawal always wins the live set: guest access is unavailable afterward.
  expect((await liveList(request)).find((item) => item.id === created.id)).toBeUndefined();
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);
  if (guestResult.status() === 404) {
    expect(await guestResult.text()).not.toContain("Sample Venue");
  }

  expect((await restore(request, created.id)).status()).toBe(200);
  const after = (await liveList(request)).find((item) => item.id === created.id)!;
  if (guestResult.status() === 404) {
    // Withdraw acquired the lock first: guest write never landed.
    expect(after).toEqual(before);
  } else {
    // Guest acquired the lock first; that write landed before withdrawal, not after.
    expect(after.status).toBe("pending");
  }
});

test("guest access returns only after restore succeeds", async ({ request }) => {
  await signIn(request);
  const created = await prepare("confirmed", "Restore then guest");
  expect((await withdraw(request, created.id)).status()).toBe(200);
  expect((await request.get(`/api/invitations/${created.token}`)).status()).toBe(404);

  const [restoreResult, guestDuringRestore] = await Promise.all([
    restore(request, created.id),
    request.get(`/api/invitations/${created.token}`),
  ]);
  expect(restoreResult.status()).toBe(200);
  expect([200, 404]).toContain(guestDuringRestore.status());
  if (guestDuringRestore.status() === 404) {
    expect(await guestDuringRestore.text()).not.toContain("Sample Venue");
  }

  const guestAfter = await request.get(`/api/invitations/${created.token}`);
  expect(guestAfter.status()).toBe(200);
  expect(await guestAfter.json()).toMatchObject({ status: "confirmed", attendance: "dinner" });

  const guestWrite = await request.post(`/api/invitations/${created.token}`, {
    data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Alex", dietary: "none" }] },
  });
  expect(guestWrite.status()).toBe(200);
});
