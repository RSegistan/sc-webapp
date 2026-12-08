import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { hashPassword } from "better-auth/crypto";
import { closeDb, getDb } from "@/lib/db";
import { account, user } from "@/lib/db/auth-schema";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const username = process.env.HOST_USERNAME?.trim();
const password = process.env.HOST_PASSWORD;
const name = process.env.HOST_NAME?.trim();
const email = process.env.HOST_EMAIL?.trim().toLowerCase();
if (!username || !password || !name || !email) {
  throw new Error("HOST_USERNAME, HOST_PASSWORD, HOST_NAME, and HOST_EMAIL are required");
}
if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
  throw new Error("HOST_USERNAME must be 3 to 30 letters, numbers, dots, hyphens, or underscores");
}
if (password.length < 8 || password.length > 128) {
  throw new Error("HOST_PASSWORD must be 8 to 128 characters");
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("HOST_EMAIL must be a valid email address");

async function provision(credentials: { username: string; password: string; name: string; email: string }) {
  const { username, password, name, email } = credentials;
  const passwordHash = await hashPassword(password);

  await getDb().transaction(async (tx) => {
    const profile = { name, email, emailVerified: true, displayUsername: username };
    const [host] = await tx.insert(user)
      .values({ ...profile, id: randomUUID(), username: username.toLowerCase() })
      .onConflictDoUpdate({ target: user.username, set: { ...profile, updatedAt: new Date() } })
      .returning({ id: user.id });
    await tx.insert(account).values({
      id: randomUUID(),
      accountId: host.id,
      providerId: "credential",
      userId: host.id,
      password: passwordHash,
    }).onConflictDoUpdate({
      target: [account.providerId, account.accountId],
      set: { password: passwordHash, updatedAt: new Date() },
    });
  });
  console.log(`Provisioned host account ${username}`);
}

provision({ username, password, name, email }).catch(() => {
  console.error("Could not provision the host account. Check the database connection, migration, and email address.");
  process.exitCode = 1;
}).finally(closeDb);
