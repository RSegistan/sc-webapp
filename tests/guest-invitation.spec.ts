import { expect, test } from "@playwright/test";
import { getE2eEnv } from "../lib/env";
import { createInvitation, reviewRsvp, saveHostRsvp, setSeatAllowance } from "../lib/rsvp";

async function invitation(seatAllowance = 2) {
  return createInvitation({ label: "Guest experience", seatAllowance });
}

test("guest can recover from invalid input, submit dinner, and edit attendance without exposing dietary notes", async ({ page, request }) => {
  const created = await invitation();
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto(`/i/${created.token}`);
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.getByRole("heading", { name: "New Year's Eve" })).toBeVisible();
  await expect(page.getByText("Sample Venue, Suite 4")).toBeVisible();
  await expect(page.getByText("$35 per person")).toBeVisible();
  await expect(page.getByText("$45 per person + 10% service + 7% tax")).toBeVisible();
  await expect(page.getByText("This invitation covers 2 guests.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open map" })).toHaveAttribute("href", "https://example.com/sample-directions");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole("link", { name: "RSVP" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Dinner only" })).toBeFocused();
  await page.getByRole("radio", { name: "Dinner only" }).check();
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("Enter a full name for each guest.")).toBeVisible();
  await page.getByLabel("Guest 1 full name").fill("Alex Rivera");
  await page.getByLabel("Food allergies or dietary restrictions").selectOption("restriction");
  await page.getByLabel("Dietary details").fill("Private peanut allergy");
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("Pending approval")).toBeVisible();
  await expect(page.getByText("Private peanut allergy")).toHaveCount(0);
  expect(await (await request.get(`/api/invitations/${created.token}`)).text()).not.toContain("Private peanut allergy");

  await page.getByRole("button", { name: "Edit RSVP" }).click();
  await expect(page.getByLabel("Dietary details")).toHaveCount(0);
  await expect(page.getByLabel("Food allergies or dietary restrictions")).toHaveValue("keep");
  await page.getByRole("radio", { name: "Dinner and after-party" }).check();
  await page.getByRole("radio", { name: "We’ll buy our own tickets" }).check();
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.getByText("Dinner and after-party", { exact: true })).toBeVisible();
  await expect(page.getByText("Private peanut allergy")).toHaveCount(0);

  const saved = await request.get(`/api/invitations/${created.token}`).then((item) => item.json());
  await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
  await page.reload();
  await expect(page.getByText("Confirmed")).toBeVisible();
  await page.getByRole("button", { name: "Edit RSVP" }).click();
  await page.getByRole("radio", { name: "Dinner only" }).check();
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.getByText("Confirmed")).toBeVisible();
  expect(saved.attendees[0].hasDietaryAnswer).toBe(true);
});

test("guest can submit a party-only response, add a guest, and cancel the whole RSVP", async ({ page }) => {
  const created = await invitation();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/i/${created.token}`);
  await page.getByRole("radio", { name: "After-party only" }).check();
  await page.getByRole("radio", { name: "Please buy tickets for us" }).check();
  await page.getByLabel("Guest 1 full name").fill("Alex Rivera");
  await page.getByRole("button", { name: "Add a guest" }).click();
  await page.getByLabel("Guest 2 full name").fill("Jamie Chen");
  await expect(page.getByLabel("Food allergies or dietary restrictions")).toHaveCount(0);
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("Pending approval")).toBeVisible();
  await page.getByRole("button", { name: "Cancel RSVP" }).click();
  await expect(page.getByText("Cancel for everyone on this invitation?")).toBeVisible();
  await page.route(`**/api/invitations/${created.token}`, (route) => route.fulfill({
    status: 503, json: { error: "Unable to save your RSVP. Try again." },
  }), { times: 1 });
  await page.getByRole("button", { name: "Cancel for everyone" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Unable to save your RSVP. Try again.");
  await expect(page.getByText("Pending approval")).toBeVisible();
  await page.getByRole("button", { name: "Cancel for everyone" }).click();
  await expect(page.getByText("Declined")).toBeVisible();
});

test("invalid links show no event details", async ({ page }) => {
  const response = await page.goto("/i/not-a-valid-invitation");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Invitation unavailable" })).toBeVisible();
  await expect(page.getByText("Sample Venue, Suite 4")).toHaveCount(0);
  await expect(page.getByText("P.H. Chaquira Plaza", { exact: false })).toHaveCount(0);
});

test("a guest who reaches the cutoff while editing sees the latest saved RSVP", async ({ page, request }) => {
  const created = await invitation(1);
  const url = `/api/invitations/${created.token}`;
  const saved = await request.post(url, { data: { attendance: "party", ticketPurchase: "guest", attendees: [{ name: "Avery Guest" }] } });
  expect(saved.ok()).toBeTruthy();
  await page.goto(`/i/${created.token}`);
  await page.getByRole("button", { name: "Edit RSVP" }).click();

  await reviewRsvp(created.id, { decision: "approve", listVersion: 1 });
  const latest = await (await request.get(url)).json();
  await page.route(`**${url}`, (route) => route.fulfill({ status: 403, json: {
    error: "The RSVP deadline has passed.",
    invitation: { ...latest, canEdit: false },
  } }), { times: 1 });
  await page.getByRole("button", { name: "Save RSVP" }).click();

  await expect(page.getByText("RSVPs closed")).toBeVisible();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit RSVP" })).toHaveCount(0);
});

test("closed invitations show the saved response without edit controls @closed", async ({ page }) => {
  test.skip(getE2eEnv().E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const created = await invitation();
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ name: "Casey Guest", dietary: "none" }] }, created.editRevision);
  await page.goto(`/i/${created.token}`);
  await expect(page.getByText("RSVPs closed")).toBeVisible();
  await expect(page.getByText("Casey Guest")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit RSVP" })).toHaveCount(0);
});

test("guests see the after-party venue and must choose who buys tickets", async ({ page }) => {
  const created = await invitation();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/i/${created.token}`);
  await expect(page.getByText("Midnight Countdown at W Panama")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open after-party map" })).toHaveAttribute("href", "https://share.google/XT5p0sjfLQgLjDFpR");
  await page.getByRole("radio", { name: "After-party only" }).check();
  await page.getByLabel("Guest 1 full name").fill("Taylor Guest");
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Choose who will buy the after-party tickets for your group.");
  await page.getByRole("radio", { name: "Please buy tickets for us" }).check();
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("You asked the host to buy after-party tickets for your group.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("You asked the host to buy after-party tickets for your group.")).toBeVisible();
  await page.getByRole("button", { name: "Edit RSVP" }).click();
  await expect(page.getByRole("radio", { name: "Please buy tickets for us" })).toBeChecked();
  await page.getByRole("radio", { name: "We’ll buy our own tickets" }).check();
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.getByText("Your group will buy its own after-party tickets.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("guest sees a reduced allowance on submit and keeps entered names to correct the list", async ({ page, request }) => {
  const created = await invitation(4);
  await page.goto(`/i/${created.token}`);
  await expect(page.getByText("This invitation covers 4 guests.")).toBeVisible();
  await page.getByRole("radio", { name: "After-party only" }).check();
  await page.getByRole("radio", { name: "We’ll buy our own tickets" }).check();
  const names = ["Alex Rivera", "Sam Lee", "Chris Park"];
  for (const [index, name] of names.entries()) {
    if (index) await page.getByRole("button", { name: "Add a guest" }).click();
    await page.getByLabel(`Guest ${index + 1} full name`).fill(name);
  }
  await setSeatAllowance({ action: "set-seat-allowance", id: created.id, seatAllowance: 2, editRevision: 0 });

  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("This invitation now allows up to 2 guests. Adjust your guest list to continue.")).toBeVisible();
  await expect(page.getByText("This invitation covers 2 guests.")).toBeVisible();
  for (const [index, name] of names.entries()) await expect(page.getByLabel(`Guest ${index + 1} full name`)).toHaveValue(name);
  expect(await (await request.get(`/api/invitations/${created.token}`)).json()).toMatchObject({ seatAllowance: 2, status: "unanswered", attendees: [] });

  await page.getByRole("button", { name: "Remove this guest" }).nth(2).click();
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("Pending approval")).toBeVisible();
  await expect(page.getByText("Alex Rivera, Sam Lee")).toBeVisible();
});
