import { expect, test } from "@playwright/test";

test("host can sign in, verify their session, and sign out while enrollment stays closed", async ({ page }) => {
  await page.goto("/host/sign-in");
  await page.getByLabel("Username").fill(process.env.HOST_USERNAME!);
  await page.getByLabel("Password").fill(process.env.HOST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);

  const session = await page.request.get(new URL("/api/auth/get-session", page.url()).href);
  expect(session.ok()).toBeTruthy();
  const sessionData = await session.json();
  expect(sessionData.user.username).toBe(process.env.HOST_USERNAME);

  const signup = await page.request.post(new URL("/api/auth/sign-up/email", page.url()).href, {
    data: {
      name: "Unauthorized user",
      email: "unauthorized@example.com",
      username: "unauthorized",
      password: "never-provisioned-password",
    },
  });
  expect(signup.ok()).toBeFalsy();

  const signOut = await page.evaluate(async () => {
    const response = await fetch("/api/auth/sign-out", { method: "POST" });
    return response.ok;
  });
  expect(signOut).toBeTruthy();
  const endedSession = await page.evaluate(async () => (await fetch("/api/auth/get-session")).json());
  expect(endedSession).toBeNull();
});

test("co-host signs in with a separate account", async ({ page }) => {
  await page.goto("/host/sign-in");
  await page.getByLabel("Username").fill(process.env.E2E_COHOST_USERNAME!);
  await page.getByLabel("Password").fill(process.env.HOST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("username or password");

  await page.getByLabel("Password").fill(process.env.E2E_COHOST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/host\/?$/);

  const session = await page.request.get("/api/auth/get-session");
  expect(session.ok()).toBeTruthy();
  expect(await session.json()).toMatchObject({ user: { username: process.env.E2E_COHOST_USERNAME } });
});
