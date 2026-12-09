import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, asc, count, eq, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { account, session, user } from "@/lib/db/auth-schema";
import {
  isValidHostEmail,
  isValidHostPassword,
  isValidHostUsername,
  MIN_HOST_PASSWORD_LENGTH,
  type HostSummary,
} from "@/lib/hosts-contract";

export class HostError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "HostError";
    this.status = status;
  }
}

export function toHostSummary(row: {
  id: string;
  name: string;
  username: string | null;
  displayUsername: string | null;
  email: string;
  createdAt: Date;
}): HostSummary {
  const username = row.username ?? "";
  return {
    id: row.id,
    name: row.name,
    username,
    displayUsername: row.displayUsername ?? username,
    email: row.email,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listHosts(): Promise<HostSummary[]> {
  const rows = await getDb()
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      displayUsername: user.displayUsername,
      email: user.email,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.createdAt), asc(user.id));

  return rows.map(toHostSummary);
}

function getPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error && error.cause && typeof error.cause === "object" && "code" in error.cause && typeof error.cause.code === "string") {
    return error.cause.code;
  }
  return undefined;
}

export async function createHost(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<HostSummary> {
  const name = input.name.trim();
  const displayUsername = input.username.trim();
  const usernameLower = displayUsername.toLowerCase();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name) {
    throw new HostError("Enter a host name.");
  }
  if (!isValidHostUsername(displayUsername)) {
    throw new HostError(
      "Username may only contain letters, numbers, underscores, dots, and hyphens.",
    );
  }
  if (!isValidHostEmail(email)) {
    throw new HostError("Enter a valid email address.");
  }
  if (!isValidHostPassword(password)) {
    throw new HostError(
      `Password must be at least ${MIN_HOST_PASSWORD_LENGTH} characters.`,
    );
  }

  const passwordHash = await hashPassword(password);

  try {
    const created = await getDb().transaction(async (tx) => {
      const [row] = await tx
        .insert(user)
        .values({
          id: randomUUID(),
          name,
          email,
          emailVerified: true,
          username: usernameLower,
          displayUsername,
        })
        .returning({
          id: user.id,
          name: user.name,
          username: user.username,
          displayUsername: user.displayUsername,
          email: user.email,
          createdAt: user.createdAt,
        });

      await tx.insert(account).values({
        id: randomUUID(),
        accountId: row.id,
        providerId: "credential",
        userId: row.id,
        password: passwordHash,
      });

      return row;
    });

    return toHostSummary(created);
  } catch (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new HostError(
        "A host with that username or email already exists.",
        409,
      );
    }
    throw error;
  }
}

export async function resetHostPassword(input: {
  hostId: string;
  password: string;
  currentHostId: string;
  currentSessionId: string;
}): Promise<void> {
  const hostId = input.hostId.trim();
  if (!hostId) {
    throw new HostError("Choose a host.");
  }
  if (!isValidHostPassword(input.password)) {
    throw new HostError(
      `Password must be at least ${MIN_HOST_PASSWORD_LENGTH} characters.`,
    );
  }

  const passwordHash = await hashPassword(input.password);

  await getDb().transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, hostId));
    if (!existing) {
      throw new HostError("Host not found.", 404);
    }

    const updated = await tx
      .update(account)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(
        and(eq(account.userId, hostId), eq(account.providerId, "credential")),
      )
      .returning({ id: account.id });

    if (updated.length === 0) {
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: hostId,
        providerId: "credential",
        userId: hostId,
        password: passwordHash,
      });
    }

    if (hostId === input.currentHostId) {
      await tx
        .delete(session)
        .where(
          and(
            eq(session.userId, hostId),
            ne(session.id, input.currentSessionId),
          ),
        );
    } else {
      await tx.delete(session).where(eq(session.userId, hostId));
    }
  });
}

export async function removeHost(input: {
  hostId: string;
  currentHostId: string;
}): Promise<void> {
  const hostId = input.hostId.trim();
  if (!hostId) {
    throw new HostError("Choose a host.");
  }
  if (hostId === input.currentHostId) {
    throw new HostError("You cannot remove your own host account.", 400);
  }

  await getDb().transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, hostId));
    if (!existing) {
      throw new HostError("Host not found.", 404);
    }

    const [{ total }] = await tx.select({ total: count() }).from(user);
    if (total <= 1) {
      throw new HostError("Cannot remove the last remaining host.", 400);
    }

    await tx.delete(user).where(eq(user.id, hostId));
  });
}
