import { expect, test } from "@playwright/test";
import { createInvitation, reviewRsvp, saveHostRsvp } from "../lib/rsvp";

async function signIn(page: import("@playwright/test").Page, username = process.env.HOST_USERNAME!, password = process.env.HOST_PASSWORD!) {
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
  await card.getByRole("button", { name: "Save host changes" }).click();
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
  await page.request.post(`/api/invitations/${partyToken}`, { data: { attendance: "party", attendees: [{ name: "Sam Rivera" }] } });
  await page.reload();
  await partyCard.getByRole("button", { name: "Mark not approved" }).click();
  await expect(partyCard).toContainText("Not approved");
  await page.request.post(`/api/invitations/${partyToken}`, { data: { attendance: "party", attendees: [{ name: "Sam Rivera" }] } });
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
  const updatedClipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(updatedClipboard).toContain(`New Year’s Eve dinner — ${baselineDinner} confirmed guest`);
  expect(updatedClipboard).not.toContain("Ana Rivera");
});

test("the catering copy includes changes made after the host opens the dashboard", async ({ page, context, request }) => {
  const invitation = await createInvitation({ label: "Catering fixture", seatAllowance: 1 });
  await saveHostRsvp(invitation.id, { attendance: "dinner", attendees: [{ name: "Riley Guest", dietary: "restriction", note: "Original sample note" }] });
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
});

test("co-host can sign in and make a late host edit after guest changes close @closed", async ({ page }) => {
  test.skip(process.env.E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  await signIn(page, process.env.E2E_COHOST_USERNAME!, process.env.E2E_COHOST_PASSWORD!);
  await page.getByLabel("Invitation label").fill("Late changes");
  await page.getByRole("button", { name: "Create invitation" }).click();
  const card = page.locator("article.invitation-card").filter({ hasText: "Late changes" });
  await expect(card).toContainText("Unanswered");
  await card.getByText("Edit or cancel RSVP").click();
  await card.getByLabel("Guest 1 name").fill("Co-host addition");
  await card.getByRole("button", { name: "Save host changes" }).click();
  await expect(card).toContainText("Pending approval");
  await expect(card).toContainText("Co-host addition");
});
