import { NextResponse } from "next/server";
import { getGuestInvitation, RsvpError, saveGuestRsvp } from "@/lib/rsvp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0", "Referrer-Policy": "no-referrer" } });
}
type Context = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const invitation = await getGuestInvitation((await params).token);
    return invitation ? privateJson(invitation) : privateJson({ error: "Invitation not found." }, 404);
  } catch {
    return privateJson({ error: "Unable to load this invitation." }, 500);
  }
}

export async function POST(request: Request, { params }: Context) {
  const currentToken = (await params).token;
  try {
    const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (contentType !== "application/json") return privateJson({ error: "Enter a valid RSVP." }, 415);
    let input: unknown;
    try { input = await request.json(); }
    catch { return privateJson({ error: "Enter a valid RSVP." }, 400); }
    return privateJson(await saveGuestRsvp(currentToken, input));
  } catch (error) {
    if (error instanceof RsvpError && error.status === 403) {
      const invitation = await getGuestInvitation(currentToken).catch(() => undefined);
      if (invitation === null) return privateJson({ error: "Invitation not found." }, 404);
      return privateJson({ error: error.message, invitation }, 403);
    }
    if (error instanceof RsvpError) return privateJson({ error: error.message, seatAllowance: error.seatAllowance }, error.status);
    return privateJson({ error: "Unable to save this RSVP." }, 500);
  }
}
