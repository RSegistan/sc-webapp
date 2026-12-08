import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getHostSession } from "@/lib/auth";
import { createInvitation, listInvitations, replaceInvitationLink, reviewRsvp, RsvpError, saveHostRsvp } from "@/lib/rsvp";

export const dynamic = "force-dynamic";

async function authorized() {
  return Boolean(await getHostSession(await headers()));
}

export async function GET() {
  if (!await authorized()) return NextResponse.json({ error: "Sign in to manage invitations." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(await listInvitations(), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!await authorized()) return NextResponse.json({ error: "Sign in to manage invitations." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") throw new RsvpError("Enter a valid request.");
    const data = body as Record<string, unknown>;
    if (data.action === "create") {
      return NextResponse.json(await createInvitation({ label: data.label as string, seatAllowance: data.seatAllowance as number }), { headers: { "Cache-Control": "private, no-store" } });
    }
    if (typeof data.id !== "string") throw new RsvpError("Choose an invitation.");
    if (data.action === "replace-link") {
      const token = await replaceInvitationLink(data.id);
      return NextResponse.json({ token }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (data.action === "review") {
      await reviewRsvp(data.id, { decision: data.decision as "approve" | "reject", listVersion: data.listVersion as number });
    } else if (data.action === "save") {
      await saveHostRsvp(data.id, data.input);
    } else {
      throw new RsvpError("Choose a valid invitation action.");
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const status = error instanceof RsvpError ? error.status : 400;
    const message = error instanceof RsvpError ? error.message : "The invitation could not be saved.";
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
