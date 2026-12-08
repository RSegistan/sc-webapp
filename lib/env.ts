import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const postgresUrl = z.url({ protocol: /^postgres(?:ql)?$/ });
const webUrl = z.url({ protocol: /^https?$/ });
const hostUsername = z.string().trim().regex(/^[a-zA-Z0-9_.-]{3,30}$/);
const hostPassword = z.string().min(8).max(128);

export function getDatabaseEnv() {
  return createEnv({
    server: {
      DATABASE_URL: postgresUrl,
      DATABASE_DRIVER: z.enum(["neon", "pg"]).optional(),
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}

export function getMigrationEnv() {
  return createEnv({
    server: {
      DATABASE_URL: postgresUrl.optional(),
      DATABASE_URL_DIRECT: postgresUrl.optional(),
      DATABASE_URL_UNPOOLED: postgresUrl.optional(),
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}

export function getAuthEnv() {
  return createEnv({
    server: {
      BETTER_AUTH_URL: webUrl,
      BETTER_AUTH_SECRET: z.string().min(32),
      VERCEL: z.enum(["0", "1"]).optional(),
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}

export function getNeonStorageEnv() {
  return createEnv({
    server: {
      AWS_ACCESS_KEY_ID: z.string().min(1),
      AWS_SECRET_ACCESS_KEY: z.string().min(1),
      AWS_ENDPOINT_URL_S3: webUrl,
      AWS_REGION: z.string().min(1),
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}

export function getEventEnv() {
  return createEnv({
    server: {
      EVENT_VENUE: z.string().trim().min(1).optional(),
      EVENT_DIRECTIONS_URL: webUrl.optional(),
      RSVP_TEST_NOW: z.iso.datetime({ offset: true }).optional(),
    },
    runtimeEnv: {
      EVENT_VENUE: process.env.EVENT_VENUE,
      EVENT_DIRECTIONS_URL: process.env.EVENT_DIRECTIONS_URL,
      RSVP_TEST_NOW: process.env.NODE_ENV === "production" ? undefined : process.env.RSVP_TEST_NOW,
    },
    emptyStringAsUndefined: true,
  });
}

export function getHostProvisionEnv() {
  return createEnv({
    server: {
      HOST_USERNAME: hostUsername,
      HOST_PASSWORD: hostPassword,
      HOST_NAME: z.string().trim().min(1),
      HOST_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}

export function getE2eEnv() {
  return createEnv({
    server: {
      E2E_BASE_URL: webUrl.refine((value) => Boolean(URL.parse(value)?.port), {
        error: "Run Playwright with npm run test:e2e to start an isolated database.",
      }),
      E2E_CLOSED: z.enum(["0", "1"]).optional(),
      HOST_USERNAME: hostUsername,
      HOST_PASSWORD: hostPassword,
      E2E_COHOST_USERNAME: hostUsername,
      E2E_COHOST_PASSWORD: hostPassword,
    },
    experimental__runtimeEnv: process.env,
    emptyStringAsUndefined: true,
  });
}
