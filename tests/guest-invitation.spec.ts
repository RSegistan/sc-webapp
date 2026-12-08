import { expect, test } from "@playwright/test";
import { createInvitation, reviewRsvp, saveHostRsvp } from "../lib/rsvp";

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
  await expect(page.getByText("This invitation covers 2 guests.")).toBeVisible();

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
  await page.getByLabel("Guest 1 full name").fill("Alex Rivera");
  await page.getByRole("button", { name: "Add a guest" }).click();
  await page.getByLabel("Guest 2 full name").fill("Jamie Chen");
  await expect(page.getByLabel("Food allergies or dietary restrictions")).toHaveCount(0);
  await page.getByRole("button", { name: "Send RSVP" }).click();
  await expect(page.getByText("Pending approval")).toBeVisible();
  await page.getByRole("button", { name: "Cancel RSVP" }).click();
  await expect(page.getByText("Cancel for everyone on this invitation?")).toBeVisible();
  await page.getByRole("button", { name: "Cancel for everyone" }).click();
  await expect(page.getByText("Declined")).toBeVisible();
});

test("invalid links show no event details", async ({ page }) => {
  await page.goto("/i/not-a-valid-invitation");
  await expect(page.getByRole("heading", { name: "Invitation unavailable" })).toBeVisible();
  await expect(page.getByText("P.H. Chaquira Plaza")).toHaveCount(0);
});

test("closed invitations show the saved response without edit controls @closed", async ({ page }) => {
  test.skip(process.env.E2E_CLOSED !== "1", "Run in the cutoff test environment.");
  const created = await invitation();
  await saveHostRsvp(created.id, { attendance: "dinner", attendees: [{ name: "Casey Guest", dietary: "none" }] });
  await page.goto(`/i/${created.token}`);
  await expect(page.getByText("RSVPs closed")).toBeVisible();
  await expect(page.getByText("Casey Guest")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit RSVP" })).toHaveCount(0);
});
