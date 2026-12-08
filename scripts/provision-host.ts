import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { config } from "dotenv";
import { closeDb, getDb } from "@/lib/db";
import { account, user } from "@/lib/db/auth-schema";
import { getHostProvisionEnv } from "@/lib/env";

config({ path: [".env.local", ".env"], quiet: true });
const { HOST_USERNAME, HOST_PASSWORD, HOST_NAME, HOST_EMAIL } = getHostProvisionEnv();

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

provision({ username: HOST_USERNAME, password: HOST_PASSWORD, name: HOST_NAME, email: HOST_EMAIL }).catch(() => {
  console.error("Could not provision the host account. Check the database connection, migration, and email address.");
  process.exitCode = 1;
}).finally(closeDb);
