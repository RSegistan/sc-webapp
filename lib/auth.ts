import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { getDb } from "@/lib/db";
import { authSchema } from "@/lib/db/auth-schema";
import { getAuthEnv } from "@/lib/env";

function createAuth() {
  const { BETTER_AUTH_SECRET, BETTER_AUTH_URL, VERCEL } = getAuthEnv();

  return betterAuth({
    appName: "New Year's Eve",
    baseURL: BETTER_AUTH_URL,
    secret: BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    disabledPaths: ["/is-username-available", "/sign-in/email"],
    plugins: [username({
      immutableUsername: true,
      usernameValidator: (value) => /^[a-zA-Z0-9_.-]+$/.test(value),
    })],
    session: { cookieCache: { enabled: false } },
    rateLimit: {
      enabled: process.env.E2E_BASE_URL == null,
      storage: "database",
      customRules: { "/sign-in/username": { window: 60, max: 10 } },
    },
    advanced: VERCEL === "1"
      ? { ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for"] } }
      : undefined,
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  authInstance ??= createAuth();
  return authInstance;
}

export async function getHostSession(requestHeaders: Headers) {
  const result = await getAuth().api.getSession({ headers: requestHeaders });
  return result?.user.username ? result : null;
}
