import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { getDb } from "@/lib/db";
import { authSchema } from "@/lib/db/auth-schema";

function createAuth() {
  if (!process.env.BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is required");
  if (!process.env.BETTER_AUTH_URL) throw new Error("BETTER_AUTH_URL is required");

  return betterAuth({
    appName: "New Year's Eve",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    disabledPaths: ["/is-username-available"],
    plugins: [username({
      immutableUsername: true,
      usernameValidator: (value) => /^[a-zA-Z0-9_.-]+$/.test(value),
    })],
    session: { cookieCache: { enabled: false } },
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;
export const auth = new Proxy({} as ReturnType<typeof createAuth>, {
  get(_target, property, receiver) {
    authInstance ??= createAuth();
    return Reflect.get(authInstance, property, receiver);
  },
  has(_target, property) {
    authInstance ??= createAuth();
    return Reflect.has(authInstance, property);
  },
});

export async function getHostSession(requestHeaders: Headers) {
  const result = await auth.api.getSession({ headers: requestHeaders });
  return result ?? null;
}
