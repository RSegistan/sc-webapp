import { expect, test, type APIRequestContext } from "@playwright/test";
import { getDb } from "../lib/db";
import { rateLimit } from "../lib/db/auth-schema";
import { getE2eEnv } from "../lib/env";

const env = getE2eEnv();

test.beforeEach(async () => {
  await getDb().delete(rateLimit);
});

async function signIn(
  request: APIRequestContext,
  username: string = env.HOST_USERNAME,
  password: string = env.HOST_PASSWORD,
) {
  const response = await request.post("/api/auth/sign-in/username", {
    data: { username, password },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

test("unauthenticated GET and POST to /host/hosts/api return 401", async ({ request }) => {
  const getRes = await request.get("/host/hosts/api");
  expect(getRes.status()).toBe(401);

  const postRes = await request.post("/host/hosts/api", {
    data: { action: "remove", hostId: "00000000-0000-4000-8000-000000000000" },
  });
  expect(postRes.status()).toBe(401);
});

test("signed-in host can list all hosts with currentHostId", async ({ request }) => {
  await signIn(request);

  const res = await request.get("/host/hosts/api");
  expect(res.status()).toBe(200);
  const body = await res.json();

  expect(typeof body.currentHostId).toBe("string");
  expect(Array.isArray(body.hosts)).toBe(true);
  expect(body.hosts.length).toBeGreaterThanOrEqual(2);

  const currentHost = body.hosts.find((h: { id: string }) => h.id === body.currentHostId);
  expect(currentHost).toBeDefined();
  expect(currentHost).toMatchObject({
    username: env.HOST_USERNAME.toLowerCase(),
    email: "host@example.com",
    name: "Sample Host",
  });
  expect(typeof currentHost.displayUsername).toBe("string");
  expect(Number.isNaN(Date.parse(currentHost.createdAt))).toBe(false);
});

test("create host returns 201 and new host can sign in with username and password", async ({
  request,
  playwright,
}) => {
  await signIn(request);

  const createRes = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "New Co-host",
      username: "New.Host_01",
      email: "new.host@example.com",
      password: "strong-password-1234",
    },
  });
  expect(createRes.status()).toBe(201);
  const created = await createRes.json();
  expect(created).toMatchObject({
    name: "New Co-host",
    username: "new.host_01",
    displayUsername: "New.Host_01",
    email: "new.host@example.com",
  });
  expect(typeof created.id).toBe("string");
  expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false);

  const newHostContext = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  try {
    await signIn(newHostContext, "New.Host_01", "strong-password-1234");
    const listRes = await newHostContext.get("/host/hosts/api");
    expect(listRes.status()).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.currentHostId).toBe(created.id);
  } finally {
    await newHostContext.dispose();
  }
});

test("create host rejects duplicate username or email with 409 and invalid inputs with 400", async ({
  request,
}) => {
  await signIn(request);

  const dupUsername = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Dup User",
      username: env.HOST_USERNAME.toUpperCase(),
      email: "unique-email-1@example.com",
      password: "strong-password-1234",
    },
  });
  expect(dupUsername.status()).toBe(409);

  const dupEmail = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Dup Email",
      username: "unique-user-1",
      email: "host@example.com",
      password: "strong-password-1234",
    },
  });
  expect(dupEmail.status()).toBe(409);

  const invalidUsername = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Bad Username",
      username: "bad user!",
      email: "unique-email-2@example.com",
      password: "strong-password-1234",
    },
  });
  expect(invalidUsername.status()).toBe(400);

  const shortPassword = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Short Password",
      username: "valid-user-2",
      email: "unique-email-3@example.com",
      password: "short-11-ch",
    },
  });
  expect(shortPassword.status()).toBe(400);
});

test("resetting another host's password invalidates their sessions and allows sign-in with new password", async ({
  request,
  playwright,
}) => {
  await signIn(request);

  const createRes = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Reset Target",
      username: "reset-target",
      email: "reset-target@example.com",
      password: "initial-password-123",
    },
  });
  expect(createRes.status()).toBe(201);
  const target = await createRes.json();

  const targetSession = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  const freshSignIn = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  try {
    await signIn(targetSession, "reset-target", "initial-password-123");
    expect((await targetSession.get("/host/hosts/api")).status()).toBe(200);

    const resetRes = await request.post("/host/hosts/api", {
      data: {
        action: "reset-password",
        hostId: target.id,
        password: "updated-password-456",
      },
    });
    expect(resetRes.status()).toBe(200);

    expect((await targetSession.get("/host/hosts/api")).status()).toBe(401);

    await signIn(freshSignIn, "reset-target", "updated-password-456");
    expect((await freshSignIn.get("/host/hosts/api")).status()).toBe(200);
  } finally {
    await targetSession.dispose();
    await freshSignIn.dispose();
  }
});

test("resetting own password keeps current session valid and revokes other sessions", async ({
  request,
  playwright,
}) => {
  await signIn(request);

  const createRes = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Self Reset Host",
      username: "self-reset-host",
      email: "self-reset@example.com",
      password: "initial-self-pass-123",
    },
  });
  expect(createRes.status()).toBe(201);
  const selfHost = await createRes.json();

  const sessionA = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  const sessionB = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  try {
    await signIn(sessionA, "self-reset-host", "initial-self-pass-123");
    await signIn(sessionB, "self-reset-host", "initial-self-pass-123");
    expect((await sessionA.get("/host/hosts/api")).status()).toBe(200);
    expect((await sessionB.get("/host/hosts/api")).status()).toBe(200);

    const resetRes = await sessionA.post("/host/hosts/api", {
      data: {
        action: "reset-password",
        hostId: selfHost.id,
        password: "new-self-password-789",
      },
    });
    expect(resetRes.status()).toBe(200);

    expect((await sessionA.get("/host/hosts/api")).status()).toBe(200);
    expect((await sessionB.get("/host/hosts/api")).status()).toBe(401);

    const shortRes = await sessionA.post("/host/hosts/api", {
      data: {
        action: "reset-password",
        hostId: selfHost.id,
        password: "too-short",
      },
    });
    expect(shortRes.status()).toBe(400);

    const missingRes = await sessionA.post("/host/hosts/api", {
      data: {
        action: "reset-password",
        hostId: "00000000-0000-4000-8000-000000000000",
        password: "valid-password-12345",
      },
    });
    expect(missingRes.status()).toBe(404);
  } finally {
    await sessionA.dispose();
    await sessionB.dispose();
  }
});

test("removing another host deletes them, invalidates their session, and blocks sign-in", async ({
  request,
  playwright,
}) => {
  await signIn(request);

  const createRes = await request.post("/host/hosts/api", {
    data: {
      action: "create",
      name: "Removable Host",
      username: "removable-host",
      email: "removable@example.com",
      password: "removable-password-123",
    },
  });
  expect(createRes.status()).toBe(201);
  const target = await createRes.json();

  const targetSession = await playwright.request.newContext({
    baseURL: env.E2E_BASE_URL,
  });
  try {
    await signIn(targetSession, "removable-host", "removable-password-123");
    expect((await targetSession.get("/host/hosts/api")).status()).toBe(200);

    const removeRes = await request.post("/host/hosts/api", {
      data: { action: "remove", hostId: target.id },
    });
    expect(removeRes.status()).toBe(200);

    expect((await targetSession.get("/host/hosts/api")).status()).toBe(401);

    const signInAgain = await targetSession.post("/api/auth/sign-in/username", {
      data: { username: "removable-host", password: "removable-password-123" },
    });
    expect(signInAgain.ok()).toBeFalsy();

    const listBody = await (await request.get("/host/hosts/api")).json();
    expect(
      listBody.hosts.find((h: { id: string }) => h.id === target.id),
    ).toBeUndefined();
  } finally {
    await targetSession.dispose();
  }
});

test("removing self returns 400, unknown host returns 404, and cross-origin POST returns 403", async ({
  request,
}) => {
  await signIn(request);

  const listBody = await (await request.get("/host/hosts/api")).json();

  const selfRemove = await request.post("/host/hosts/api", {
    data: { action: "remove", hostId: listBody.currentHostId },
  });
  expect(selfRemove.status()).toBe(400);
  expect((await selfRemove.json()).error).toContain("your own host account");

  const missingRemove = await request.post("/host/hosts/api", {
    data: {
      action: "remove",
      hostId: "00000000-0000-4000-8000-000000000000",
    },
  });
  expect(missingRemove.status()).toBe(404);

  const badOrigin = await request.post("/host/hosts/api", {
    headers: { origin: "https://attacker.example" },
    data: { action: "remove", hostId: listBody.currentHostId },
  });
  expect(badOrigin.status()).toBe(403);
});
