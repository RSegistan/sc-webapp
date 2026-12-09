import { expect, test } from "@playwright/test";
import { getE2eEnv } from "../lib/env";

const { HOST_USERNAME, HOST_PASSWORD } = getE2eEnv();

async function signIn(
  page: import("@playwright/test").Page,
  username = HOST_USERNAME,
  password = HOST_PASSWORD,
) {
  await page.goto("/host/sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);
}

test("unauthenticated visitor is redirected from /host/hosts to /host/sign-in", async ({
  page,
}) => {
  await page.goto("/host/hosts");
  await expect(page).toHaveURL(/\/host\/sign-in/);
});

test("host navigates between /host and /host/hosts and sees their own account marked", async ({
  page,
}) => {
  await signIn(page);

  await page.getByRole("link", { name: "Manage hosts" }).click();
  await expect(page).toHaveURL(/\/host\/hosts\/?$/);
  await expect(
    page.getByRole("heading", { name: "Manage hosts" }),
  ).toBeVisible();

  const ownRow = page
    .locator("article.host-card")
    .filter({ hasText: HOST_USERNAME });
  await expect(ownRow).toBeVisible();
  await expect(ownRow).toContainText("You");

  await page.getByRole("link", { name: "Back to invitations" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);
});

test("host creates a new host, sees one-time copyable credentials, and sees duplicate errors", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await page.goto("/host/hosts");

  const passwordInput = page.getByLabel("Password");
  const initialPassword = await passwordInput.inputValue();
  expect(initialPassword.length).toBeGreaterThanOrEqual(16);

  await page.getByRole("button", { name: "Generate" }).click();
  const regeneratedPassword = await passwordInput.inputValue();
  expect(regeneratedPassword.length).toBeGreaterThanOrEqual(16);
  expect(regeneratedPassword).not.toBe(initialPassword);

  const uniqueSuffix = Date.now();
  const newUsername = `cohost-${uniqueSuffix}`;
  const newEmail = `${newUsername}@example.com`;
  const customPassword = `StrongPass-${uniqueSuffix}!`;

  await page.getByLabel("Name", { exact: true }).fill("Elena Co-Host");
  await page.getByLabel("Username").fill(newUsername);
  await page.getByLabel("Email").fill(newEmail);
  await passwordInput.fill(customPassword);
  await page.getByRole("button", { name: "Create host" }).click();

  const credentialsCard = page.getByRole("region", {
    name: "One-time credentials",
  });
  await expect(credentialsCard).toBeVisible();
  await expect(credentialsCard).toContainText(newUsername);
  await expect(credentialsCard).toContainText(customPassword);

  await credentialsCard
    .getByRole("button", { name: "Copy credentials" })
    .click();
  await expect(page.getByRole("status")).toContainText("Credentials copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(newUsername);
  expect(copied).toContain(customPassword);

  await credentialsCard.getByRole("button", { name: "Dismiss" }).click();
  await expect(credentialsCard).toHaveCount(0);

  const newHostCard = page
    .locator("article.host-card")
    .filter({ hasText: newUsername });
  await expect(newHostCard).toBeVisible();
  await expect(newHostCard).toContainText("Elena Co-Host");
  await expect(newHostCard).toContainText(newEmail);

  // Duplicate username shows an error alert
  await page.getByLabel("Name", { exact: true }).fill("Duplicate Co-Host");
  await page.getByLabel("Username").fill(newUsername);
  await page.getByLabel("Email").fill(`dup-${uniqueSuffix}@example.com`);
  await page.getByRole("button", { name: "Create host" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "already exists",
  );
});

test("host resets another host's password and removes another host with inline confirmation while self-remove is hidden", async ({
  page,
  browser,
}) => {
  await signIn(page);
  await page.goto("/host/hosts");

  const ownCard = page
    .locator("article.host-card")
    .filter({ hasText: HOST_USERNAME });
  await expect(ownCard.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await expect(
    ownCard.getByRole("button", { name: "Reset password" }),
  ).toBeVisible();

  const uniqueSuffix = Date.now();
  const targetUsername = `temp-host-${uniqueSuffix}`;
  const targetEmail = `${targetUsername}@example.com`;
  const initialPassword = `InitialPass-${uniqueSuffix}!`;
  const resetPassword = `ResetPass-${uniqueSuffix}!`;

  await page.getByLabel("Name", { exact: true }).fill("Temp Co-Host");
  await page.getByLabel("Username").fill(targetUsername);
  await page.getByLabel("Email").fill(targetEmail);
  await page.getByLabel("Password").fill(initialPassword);
  await page.getByRole("button", { name: "Create host" }).click();

  const targetCard = page
    .locator("article.host-card")
    .filter({ hasText: targetUsername });
  await expect(targetCard).toBeVisible();

  // Reset password via inline form
  await targetCard.getByRole("button", { name: "Reset password" }).click();
  const newPasswordInput = targetCard.getByLabel("New password");
  const prefilled = await newPasswordInput.inputValue();
  expect(prefilled.length).toBeGreaterThanOrEqual(16);

  await targetCard.getByRole("button", { name: "Generate" }).click();
  const regenerated = await newPasswordInput.inputValue();
  expect(regenerated.length).toBeGreaterThanOrEqual(16);
  expect(regenerated).not.toBe(prefilled);

  await newPasswordInput.fill(resetPassword);
  await targetCard.getByRole("button", { name: "Save password" }).click();

  const credentialsCard = page.getByRole("region", {
    name: "One-time credentials",
  });
  await expect(credentialsCard).toBeVisible();
  await expect(credentialsCard).toContainText(targetUsername);
  await expect(credentialsCard).toContainText(resetPassword);

  // Verify the reset password signs in
  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  await signIn(otherPage, targetUsername, resetPassword);
  await otherContext.close();

  // Remove another host with inline confirmation (cancel first, then confirm)
  await targetCard.getByRole("button", { name: "Remove" }).click();
  await expect(
    targetCard.getByRole("button", { name: "Confirm remove" }),
  ).toBeVisible();
  await targetCard.getByRole("button", { name: "Cancel" }).click();
  await expect(
    targetCard.getByRole("button", { name: "Confirm remove" }),
  ).toHaveCount(0);

  await targetCard.getByRole("button", { name: "Remove" }).click();
  await targetCard.getByRole("button", { name: "Confirm remove" }).click();
  await expect(
    page.locator("article.host-card").filter({ hasText: targetUsername }),
  ).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Host removed");
});
