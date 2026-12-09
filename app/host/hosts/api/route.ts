import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getHostSession } from "@/lib/auth";
import { getAuthEnv } from "@/lib/env";
import {
  createHost,
  HostError,
  listHosts,
  removeHost,
  resetHostPassword,
} from "@/lib/hosts";

export const dynamic = "force-dynamic";

export async function GET() {
  const hostSession = await getHostSession(await headers());
  if (!hostSession) {
    return NextResponse.json(
      { error: "Sign in to manage hosts." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const hosts = await listHosts();
  return NextResponse.json(
    { currentHostId: hostSession.user.id, hosts },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let allowedOrigin: string;
    try {
      allowedOrigin = new URL(getAuthEnv().BETTER_AUTH_URL).origin;
    } catch {
      return NextResponse.json(
        { error: "Request origin is not allowed." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (origin !== allowedOrigin) {
      return NextResponse.json(
        { error: "Request origin is not allowed." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const hostSession = await getHostSession(await headers());
  if (!hostSession) {
    return NextResponse.json(
      { error: "Sign in to manage hosts." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json(
      { error: "Enter a valid request." },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new HostError("Enter a valid request.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HostError("Enter a valid request.");
    }

    const data = body as Record<string, unknown>;
    if (data.action === "create") {
      if (
        typeof data.name !== "string" ||
        typeof data.username !== "string" ||
        typeof data.email !== "string" ||
        typeof data.password !== "string"
      ) {
        throw new HostError("Enter name, username, email, and password.");
      }
      const created = await createHost({
        name: data.name,
        username: data.username,
        email: data.email,
        password: data.password,
      });
      return NextResponse.json(created, {
        status: 201,
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    if (data.action === "reset-password") {
      if (
        typeof data.hostId !== "string" ||
        typeof data.password !== "string"
      ) {
        throw new HostError("Choose a host and enter a new password.");
      }
      await resetHostPassword({
        hostId: data.hostId,
        password: data.password,
        currentHostId: hostSession.user.id,
        currentSessionId: hostSession.session.id,
      });
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    if (data.action === "remove") {
      if (typeof data.hostId !== "string") {
        throw new HostError("Choose a host.");
      }
      await removeHost({
        hostId: data.hostId,
        currentHostId: hostSession.user.id,
      });
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    throw new HostError("Choose a valid host action.");
  } catch (error) {
    const status = error instanceof HostError ? error.status : 500;
    const message =
      error instanceof HostError
        ? error.message
        : "The host action could not be completed.";
    return NextResponse.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
