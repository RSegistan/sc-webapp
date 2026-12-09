import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getHostSession } from "@/lib/auth";
import { getAuthEnv } from "@/lib/env";
import {
  createInvitation,
  getHostInvitation,
  listInvitations,
  replaceHostInvitationLink,
  restoreInvitation,
  reviewRsvp,
  RsvpError,
  saveHostRsvp,
  setSeatAllowance,
  withdrawInvitation,
} from "@/lib/rsvp";
import type { HostInvitation } from "@/lib/rsvp-contract";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function authorized() {
  return Boolean(await getHostSession(await headers()));
}

export async function GET(request: Request) {
  if (!(await authorized()))
    return NextResponse.json(
      { error: "Sign in to manage invitations." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const view = searchParams.get("view");
  if (id !== null && view === null) {
    if (!UUID_PATTERN.test(id))
      return NextResponse.json(
        { error: "Choose an invitation." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    const invitation = await getHostInvitation(id);
    if (!invitation)
      return NextResponse.json(
        { error: "Invitation not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    return NextResponse.json(invitation, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if (view !== null && view !== "withdrawn")
    return NextResponse.json(
      { error: "Choose a valid invitation list." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  return NextResponse.json(
    await listInvitations(view === "withdrawn" ? { view: "withdrawn" } : undefined),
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
    if (origin !== allowedOrigin)
      return NextResponse.json(
        { error: "Request origin is not allowed." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
  }
  if (!(await authorized()))
    return NextResponse.json(
      { error: "Sign in to manage invitations." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== "application/json")
    return NextResponse.json(
      { error: "Enter a valid request." },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new RsvpError("Enter a valid request.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new RsvpError("Enter a valid request.");
    const data = body as Record<string, unknown>;
    if (data.action === "create") {
      if (
        typeof data.label !== "string" ||
        typeof data.seatAllowance !== "number"
      )
        throw new RsvpError(
          "Enter an invitation label and a whole number of seats greater than zero.",
        );
      return NextResponse.json(
        await createInvitation({
          label: data.label,
          seatAllowance: data.seatAllowance,
        }),
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (typeof data.id !== "string" || !UUID_PATTERN.test(data.id)) {
      throw new RsvpError("Choose an invitation.");
    }
    if (data.action === "replace-link") {
      const { token, invitation } = await replaceHostInvitationLink(data.id);
      return NextResponse.json(
        { token, invitation },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (data.action === "withdraw") {
      await withdrawInvitation(data.id);
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    let invitation: HostInvitation;
    if (data.action === "restore") {
      invitation = await restoreInvitation(data.id);
    } else if (data.action === "review") {
      if (
        (data.decision !== "approve" && data.decision !== "reject") ||
        typeof data.listVersion !== "number" ||
        !Number.isInteger(data.listVersion) ||
        data.listVersion < 0
      )
        throw new RsvpError(
          "Choose a valid RSVP decision and reviewed guest list.",
        );
      invitation = await reviewRsvp(data.id, {
        decision: data.decision,
        listVersion: data.listVersion,
      });
    } else if (data.action === "set-seat-allowance") {
      if (typeof data.seatAllowance !== "number")
        throw new RsvpError("Enter a whole number of seats from 1 to 2,147,483,647.");
      if (typeof data.editRevision !== "number")
        throw new RsvpError("Reload this invitation before editing it.", 409);
      invitation = await setSeatAllowance({
        action: "set-seat-allowance",
        id: data.id,
        seatAllowance: data.seatAllowance,
        editRevision: data.editRevision,
      });
    } else if (data.action === "save") {
      if (
        typeof data.editRevision !== "number" ||
        !Number.isInteger(data.editRevision) ||
        data.editRevision < 0
      )
        throw new RsvpError("Reload this invitation before editing it.", 409);
      invitation = await saveHostRsvp(data.id, data.input, data.editRevision);
    } else {
      throw new RsvpError("Choose a valid invitation action.");
    }
    return NextResponse.json(
      { ok: true, invitation },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const status = error instanceof RsvpError ? error.status : 500;
    const message =
      error instanceof RsvpError
        ? error.message
        : "The invitation could not be saved.";
    return NextResponse.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
