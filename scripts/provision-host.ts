import { loadEnvConfig } from "@next/env";
import { eq } from "drizzle-orm";

loadEnvConfig(process.cwd());

const username = process.env.HOST_USERNAME?.trim();
const password = process.env.HOST_PASSWORD;
const name = process.env.HOST_NAME?.trim();
const email = process.env.HOST_EMAIL?.trim().toLowerCase();
if (!username || !password || !name || !email) {
  throw new Error("HOST_USERNAME, HOST_PASSWORD, HOST_NAME, and HOST_EMAIL are required");
}
if (password.length < 8) throw new Error("HOST_PASSWORD must be at least 8 characters");
const host = { username, password, name, email };

async function provision(credentials: typeof host) {
  const [{ auth }, { getDb, closeDb }, { user }] = await Promise.all([
    import("@/lib/auth"), import("@/lib/db"), import("@/lib/db/auth-schema"),
  ]);
  const ctx = await auth.$context;
  const db = getDb();
  const existing = await db.select({ id: user.id }).from(user)
    .where(eq(user.username, credentials.username.toLowerCase())).limit(1);
  const userRecord = existing[0]
    ? await ctx.internalAdapter.updateUser(existing[0].id, { name: credentials.name, email: credentials.email })
    : await ctx.internalAdapter.createUser({
      name: credentials.name,
      email: credentials.email,
      emailVerified: true,
      username: credentials.username.toLowerCase(),
      displayUsername: credentials.username,
    }, { method: "credential" });

  const credential = await ctx.internalAdapter.findCredentialAccount(userRecord.id);
  const passwordHash = await ctx.password.hash(credentials.password);
  if (credential) await ctx.internalAdapter.updatePassword(userRecord.id, passwordHash);
  else await ctx.internalAdapter.createAccount({
    accountId: userRecord.id,
    providerId: "credential",
    userId: userRecord.id,
    password: passwordHash,
  });
  console.log(`Provisioned host account ${credentials.username}`);
  await closeDb();
}

provision(host).catch(async (error) => {
  console.error(error);
  process.exitCode = 1;
  const { closeDb } = await import("@/lib/db");
  await closeDb();
});
