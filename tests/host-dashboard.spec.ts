import { expect, test } from "@playwright/test";
import { getE2eEnv } from "../lib/env";
import { createInvitation, reviewRsvp, saveHostRsvp } from "../lib/rsvp";

const { HOST_USERNAME, HOST_PASSWORD, E2E_CLOSED, E2E_COHOST_USERNAME, E2E_COHOST_PASSWORD } = getE2eEnv();

async function signIn(page: import("@playwright/test").Page, username = HOST_USERNAME, password = HOST_PASSWORD) {
  await page.goto("/host/sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);
}

test("host creates and rotates invitations, reviews current guests, and copies the live catering summary", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  const summaryCounts = page.locator(".dashboard-summary strong");
  const baselineDinner = Number(await summaryCounts.nth(0).textContent());
  const baselineParty = Number(await summaryCounts.nth(1).textContent());
  const baselineBoth = Number(await summaryCounts.nth(2).textContent());
  const anonymousRead = await page.request.get("/host/api", { headers: { cookie: "" } });
  expect(anonymousRead.status()).toBe(401);

  await page.getByLabel("Invitation label").fill("Rivera family");
  await page.getByLabel("Seats", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Create invitation" }).click();
  const card = page.locator("article.invitation-card").filter({ hasText: "Rivera family" });
  await expect(card).toContainText("Unanswered");
  const oldLink = await card.locator(".invitation-url").textContent();
  expect(oldLink).toContain("/i/");
  await card.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("status")).toContainText("Invitation link copied");
  await card.getByRole("button", { name: "Replace link" }).click();
  await expect(page.getByRole("status")).toContainText("New invitation link copied");
  const currentLink = await card.locator(".invitation-url").textContent();
  expect(currentLink).not.toBe(oldLink);
  const token = currentLink!.split("/i/")[1];
  expect((await page.request.get(`/api/invitations/${oldLink!.split("/i/")[1]}`)).status()).toBe(404);

  const guestUrl = `/api/invitations/${token}`;
  const guestResponse = await page.request.post(guestUrl, { data: { attendance: "dinner", attendees: [{ name: "Ana Rivera", dietary: "restriction", note: "Peanut allergy" }, { name: "Luis Rivera", dietary: "none" }] } });
  expect(guestResponse.status()).toBe(200);
  await page.reload();
  await expect(card).toContainText("Pending approval");
  await expect(page.getByText("Dinner only + both")).toBeVisible();
  await expect(summaryCounts.nth(0)).toHaveText(String(baselineDinner));

  const snapshotResponse = await page.request.get("/host/api");
  const [pending] = (await snapshotResponse.json()).filter((item: { label: string }) => item.label === "Rivera family");
  await page.request.post(guestUrl, { data: { attendance: "dinner", attendees: [{ name: "Ana Rivera", dietary: "restriction", note: "Peanut allergy" }, { name: "Mia Rivera", dietary: "none" }] } });
  const stale = await page.request.post("/host/api", { data: { action: "review", id: pending.id, decision: "approve", listVersion: pending.listVersion } });
  expect(stale.status()).toBe(409);
  await page.reload();
  await expect(card).toContainText("Mia Rivera");
  await card.getByRole("button", { name: "Approve reviewed list" }).click();
  await expect(summaryCounts.nth(0)).toHaveText(String(baselineDinner + 2));
  await expect(card).toContainText("Confirmed");
  await expect(page.getByRole("region", { name: "Dinner only", exact: true })).toContainText("Ana Rivera");

  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByRole("status")).toContainText("Catering summary copied");
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toContain(`New Year’s Eve dinner — ${baselineDinner + 2} confirmed guests`);
  expect(clipboard).toContain("Ana Rivera: Peanut allergy");

  await card.getByText("Edit or cancel RSVP").click();
  await card.getByRole("combobox", { name: "Attendance" }).selectOption("both");
  await card.getByRole("combobox", { name: "After-party tickets" }).selectOption("host");
  await card.getByRole("button", { name: "Save host changes" }).click();
  const afterAttendanceEdit = (await (await page.request.get("/host/api")).json()).find((item: { label: string }) => item.label === "Rivera family");
  expect(afterAttendanceEdit).toMatchObject({ attendance: "both", status: "confirmed", ticketPurchase: "host" });
  await expect(card).toContainText("Host to buy for 2 guests");
  await expect(summaryCounts.nth(0)).toHaveText(String(baselineDinner + 2));
  await expect(summaryCounts.nth(1)).toHaveText(String(baselineParty + 2));
  await expect(summaryCounts.nth(2)).toHaveText(String(baselineBoth + 2));
  await expect(page.getByRole("region", { name: "Both", exact: true })).toContainText("Ana Rivera");
  await expect(page.getByRole("region", { name: "Dinner only", exact: true })).not.toContainText("Ana Rivera");

  await page.getByLabel("Invitation label").fill("Party group");
  await page.getByLabel("Seats", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Create invitation" }).click();
  const partyCard = page.locator("article.invitation-card").filter({ hasText: "Party group" });
  const partyToken = (await partyCard.locator(".invitation-url").textContent())!.split("/i/")[1];
  await page.request.post(`/api/invitations/${partyToken}`, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Sam Rivera" }] } });
  await page.reload();
  await partyCard.getByRole("button", { name: "Mark not approved" }).click();
  await expect(partyCard).toContainText("Not approved");
  await page.request.post(`/api/invitations/${partyToken}`, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Sam Rivera" }] } });
  await page.reload();
  await partyCard.getByRole("button", { name: "Approve reviewed list" }).click();
  await expect(summaryCounts.nth(0)).toHaveText(String(baselineDinner + 2));
  await expect(summaryCounts.nth(1)).toHaveText(String(baselineParty + 3));
  await expect(summaryCounts.nth(2)).toHaveText(String(baselineBoth + 2));
  await expect(page.getByRole("region", { name: "After-party only", exact: true })).toContainText("Sam Rivera");

  await card.getByText("Edit or cancel RSVP").click();
  await card.getByRole("button", { name: "Cancel RSVP" }).click();
  await expect(card).toContainText("Declined");
  await expect(summaryCounts.nth(0)).toHaveText(String(baselineDinner));
  await expect(summaryCounts.nth(1)).toHaveText(String(baselineParty + 1));
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`New Year’s Eve dinner — ${baselineDinner} confirmed guest`);
  const updatedClipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(updatedClipboard).not.toContain("Ana Rivera");
});

test("the catering copy includes changes made after the host opens the dashboard", async ({ page, context, request }) => {
  const invitation = await createInvitation({ label: "Catering fixture", seatAllowance: 1 });
  await saveHostRsvp(invitation.id, { attendance: "dinner", attendees: [{ name: "Riley Guest", dietary: "restriction", note: "Original sample note" }] }, invitation.editRevision);
  await reviewRsvp(invitation.id, { decision: "approve", listVersion: 1 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await expect(page.getByText("Riley Guest: Original sample note", { exact: false })).toBeVisible();

  const saved = await request.post(`/api/invitations/${invitation.token}`, { data: {
    attendance: "dinner",
    attendees: [{ name: "Riley Guest", dietary: "restriction", note: "Updated sample note" }],
  } });
  expect(saved.ok()).toBeTruthy();

  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Riley Guest: Updated sample note");

  await page.evaluate(() => navigator.clipboard.writeText("Existing clipboard contents"));
  await page.route("**/host/api", (route) => route.fulfill({ status: 503, json: { error: "Could not load the latest guest list." } }), { times: 1 });
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByRole("status")).toHaveText("Could not load the latest guest list. Try again.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Existing clipboard contents");
});

test("co-host can make a late attendance edit to an existing approved RSVP after guest changes close @closed", async ({ page }) => {
  test.skip(E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const invitation = await createInvitation({ label: "Approved late edit", seatAllowance: 1 });
  await saveHostRsvp(invitation.id, { attendance: "dinner", attendees: [{ name: "Approved guest", dietary: "none" }] }, invitation.editRevision);
  await reviewRsvp(invitation.id, { decision: "approve", listVersion: 1 });
  await signIn(page, E2E_COHOST_USERNAME, E2E_COHOST_PASSWORD);
  const card = page.locator("article.invitation-card").filter({ hasText: "Approved late edit" });
  await expect(card).toContainText("Confirmed");
  await card.getByText("Edit or cancel RSVP").click();
  await card.getByRole("combobox", { name: "Attendance" }).selectOption("party");
  await card.getByRole("button", { name: "Save host changes" }).click();
  await expect(card).toContainText("Confirmed");
  await expect(card).toContainText("Approved guest");
  await expect(page.getByRole("region", { name: "After-party only", exact: true })).toContainText("Approved guest");
  await expect(page.getByRole("region", { name: "Dinner only", exact: true })).not.toContainText("Approved guest");
});

test("a stale host edit reloads the current RSVP instead of replacing it", async ({ page }) => {
  const invitation = await createInvitation({ label: "Stale host edit", seatAllowance: 1 });
  await signIn(page);
  const card = page.locator("article.invitation-card").filter({ hasText: invitation.label });
  await card.getByText("Edit or cancel RSVP").click();
  await card.getByLabel("Guest 1 name").fill("Unsaved host name");
  const changedElsewhere = await page.request.post("/host/api", { data: {
    action: "save", id: invitation.id, editRevision: 0,
    input: { attendance: "dinner", attendees: [{ name: "Current server name", dietary: "none" }] },
  } });
  expect(changedElsewhere.ok()).toBeTruthy();
  await card.getByRole("button", { name: "Save host changes" }).click();
  await expect(page.getByRole("status")).toContainText("changed while you were editing");
  await expect(card).toContainText("Current server name");
  await expect(card).not.toContainText("Unsaved host name");
});

test("host API validates JSON content and rejects foreign origins", async ({ page }) => {
  await signIn(page);
  const wrongType = await page.request.post("/host/api", { data: "{}", headers: { "content-type": "text/plain" } });
  expect(wrongType.status()).toBe(415);
  const foreignOrigin = await page.request.post("/host/api", { data: {}, headers: { origin: "https://attacker.example" } });
  expect(foreignOrigin.status()).toBe(403);
  const malformed = await page.request.post("/host/api", { data: { action: "create", label: 42, seatAllowance: "one" } });
  expect(malformed.status()).toBe(400);
});

test("host can withdraw an invitation, find it in withdrawn history, and restore it", async ({ page }) => {
  const invitation = await createInvitation({ label: "Withdraw dashboard fixture", seatAllowance: 1 });
  await saveHostRsvp(
    invitation.id,
    { attendance: "dinner", attendees: [{ name: "Withdrawn Guest", dietary: "none" }] },
    invitation.editRevision,
  );
  await reviewRsvp(invitation.id, { decision: "approve", listVersion: 1 });
  await signIn(page);

  const summaryCounts = page.locator(".dashboard-summary strong");
  const dinnerBefore = Number(await summaryCounts.nth(0).textContent());
  const card = page.locator("article.invitation-card").filter({ hasText: "Withdraw dashboard fixture" });
  await expect(card).toContainText("Confirmed");
  await expect(card.getByRole("button", { name: "Replace link" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Edit seat allowance" })).toBeVisible();
  await expect(card.getByText("Edit or cancel RSVP")).toBeVisible();

  await card.getByRole("button", { name: "Withdraw" }).click();
  await expect(page.locator("article.invitation-card").filter({ hasText: "Withdraw dashboard fixture" })).toHaveCount(0);
  await expect(summaryCounts.nth(0)).toHaveText(String(dinnerBefore - 1));
  await expect(page.getByRole("region", { name: "Dinner only", exact: true })).not.toContainText("Withdrawn Guest");

  await page.getByRole("radio", { name: "Withdrawn" }).click();
  await expect(page.getByRole("heading", { name: "Create a private link" })).toBeVisible();
  const withdrawn = page.locator("article.invitation-card").filter({ hasText: "Withdraw dashboard fixture" });
  await expect(withdrawn).toBeVisible();
  await expect(withdrawn).toContainText("Withdrawn");
  await expect(withdrawn.getByRole("button", { name: "Restore" })).toBeVisible();
  await expect(withdrawn.getByRole("button", { name: "Replace link" })).toHaveCount(0);
  await expect(withdrawn.getByRole("button", { name: "Edit seat allowance" })).toHaveCount(0);
  await expect(withdrawn.getByText("Edit or cancel RSVP")).toHaveCount(0);
  await expect(withdrawn.getByRole("button", { name: "Approve reviewed list" })).toHaveCount(0);

  await withdrawn.getByRole("button", { name: "Restore" }).click();
  await expect(page.locator("article.invitation-card").filter({ hasText: "Withdraw dashboard fixture" })).toHaveCount(0);

  await page.getByRole("radio", { name: "Live" }).click();
  const restored = page.locator("article.invitation-card").filter({ hasText: "Withdraw dashboard fixture" });
  await expect(restored).toContainText("Confirmed");
  await expect(summaryCounts.nth(0)).toHaveText(String(dinnerBefore));
  await expect(page.getByRole("region", { name: "Dinner only", exact: true })).toContainText("Withdrawn Guest");
  await expect(restored.getByRole("button", { name: "Withdraw" })).toBeVisible();
});
