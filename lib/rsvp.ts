import { randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "./db";
import { attendees, invitations, rsvps } from "./db/rsvp-schema";
import { guestCanEdit, guestEventDetails } from "./event";
import type { GuestInvitation, HostInvitation, RsvpInput, RsvpStatus } from "./rsvp-contract";

export class RsvpError extends Error {
  constructor(message: string, readonly status = 400) { super(message); this.name = "RsvpError"; }
}

type InvitationRow = typeof invitations.$inferSelect;
type Person = { id: string; name: string; dietary: "none" | "restriction" | null; note: string | null };
function token() { return randomBytes(24).toString("base64url"); }

function validate(input: unknown, seatAllowance: number): RsvpInput {
  if (!input || typeof input !== "object") throw new RsvpError("Enter a valid RSVP.");
  const value = input as RsvpInput;
  if (!["dinner", "party", "both", "decline"].includes(value.attendance) || !Array.isArray(value.attendees)) throw new RsvpError("Enter a valid RSVP.");
  if (value.attendance === "decline") {
    if (value.attendees.length) throw new RsvpError("A declined invitation cannot include guests.");
    return { attendance: "decline", attendees: [] };
  }
  if (!value.attendees.length) throw new RsvpError("Add at least one guest or decline the invitation.");
  if (value.attendees.length > seatAllowance) throw new RsvpError(`This invitation allows up to ${seatAllowance} guest${seatAllowance === 1 ? "" : "s"}.`);
  const attendees = value.attendees.map((item) => {
    if (!item || typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 120) throw new RsvpError("Enter a name for each guest.");
    if (value.attendance !== "party" && !["keep", "none", "restriction"].includes(item.dietary ?? "")) throw new RsvpError("Answer the dietary question for each dinner guest.");
    if (item.dietary === "restriction" && (typeof item.note !== "string" || !item.note.trim())) throw new RsvpError("Add a note for each dietary restriction.");
    if (item.note && item.note.length > 2000) throw new RsvpError("Dietary notes must be 2,000 characters or fewer.");
    return { ...item, name: item.name.trim() };
  });
  return { attendance: value.attendance, attendees };
}

async function readAttendees(db: Pick<ReturnType<typeof getDb>, "select">, invitationId: string): Promise<Person[]> {
  return db.select({ id: attendees.id, name: attendees.name, dietary: attendees.dietary, note: attendees.note })
    .from(rsvps).innerJoin(attendees, eq(attendees.rsvpId, rsvps.id)).where(eq(rsvps.invitationId, invitationId));
}

function project(row: InvitationRow, people: Person[], canEdit: boolean): GuestInvitation {
  const event = guestEventDetails();
  return {
    seatAllowance: row.seatAllowance, status: row.status, attendance: row.attendance,
    attendees: people.map(({ id, name, dietary }) => ({ id, name, hasDietaryAnswer: dietary !== null })),
    canEdit, event,
  };
}

export async function getGuestInvitation(currentToken: string): Promise<GuestInvitation | null> {
  const db = getDb();
  const found = await db.select().from(invitations).where(eq(invitations.token, currentToken)).limit(1);
  if (!found[0]) return null;
  const people = await readAttendees(db, found[0].id);
  return project(found[0], people, guestCanEdit());
}

export async function saveGuestRsvp(currentToken: string, rawInput: unknown): Promise<GuestInvitation> {
  return getDb().transaction(async (tx) => {
    const found = await tx.select().from(invitations).where(eq(invitations.token, currentToken)).limit(1);
    if (!found[0]) throw new RsvpError("This invitation link is no longer available.", 404);
    const locked = await tx.select({ id: invitations.id }).from(invitations).where(eq(invitations.id, found[0].id)).for("update");
    const current = locked.length ? await tx.select().from(invitations).where(and(eq(invitations.id, found[0].id), eq(invitations.token, currentToken))).limit(1) : [];
    const row = current[0];
    if (!row) throw new RsvpError("This invitation link is no longer available.", 404);
    if (!guestCanEdit()) throw new RsvpError("The RSVP deadline has passed.", 403);
    const input = validate(rawInput, row.seatAllowance);
    const oldPeople = await readAttendees(tx, row.id);
    const sameGuestList = oldPeople.length === input.attendees.length && oldPeople.every((p, i) => p.name === input.attendees[i].name);
    const listChanged = !sameGuestList;
    const status: RsvpStatus = input.attendance === "decline" ? "declined" : row.status === "confirmed" && !listChanged ? "confirmed" : "pending";
    const existing = await tx.select().from(rsvps).where(eq(rsvps.invitationId, row.id)).limit(1);
    const rsvpId = existing[0]?.id ?? randomUUID();
    if (!existing[0]) await tx.insert(rsvps).values({ id: rsvpId, invitationId: row.id });
    await tx.delete(attendees).where(eq(attendees.rsvpId, rsvpId));
    if (input.attendees.length) await tx.insert(attendees).values(input.attendees.map((person) => ({ id: randomUUID(), rsvpId, name: person.name, dietary: person.dietary === "keep" ? oldPeople.find((old) => old.id === person.id)?.dietary ?? null : person.dietary === "none" ? "none" : person.dietary === "restriction" ? "restriction" : null, note: person.dietary === "keep" ? oldPeople.find((old) => old.id === person.id)?.note ?? null : person.note?.trim() ?? null })));
    const listVersion = listChanged ? row.listVersion + 1 : row.listVersion;
    await tx.update(invitations).set({ status, attendance: input.attendance, listVersion }).where(eq(invitations.id, row.id));
    const updated = { ...row, status, attendance: input.attendance, listVersion };
    return project(updated, await readAttendees(tx, row.id), guestCanEdit());
  });
}

export async function createInvitation(input: { label: string; seatAllowance: number }): Promise<HostInvitation> {
  if (!input.label?.trim() || !Number.isInteger(input.seatAllowance) || input.seatAllowance < 1 || input.seatAllowance > 20) throw new RsvpError("Enter a label and a seat allowance from 1 to 20.");
  const [row] = await getDb().insert(invitations).values({ id: randomUUID(), label: input.label.trim(), token: token(), seatAllowance: input.seatAllowance }).returning();
  return { ...row, attendance: null, status: "unanswered", listVersion: 0, attendees: [] };
}

export async function listInvitations(): Promise<HostInvitation[]> {
  const db = getDb();
  const rows = await db.select().from(invitations).orderBy(invitations.createdAt);
  return Promise.all(rows.map(async (row) => ({ id: row.id, label: row.label, token: row.token, seatAllowance: row.seatAllowance, status: row.status, attendance: row.attendance, listVersion: row.listVersion, attendees: await readAttendees(db, row.id) })));
}

export async function replaceInvitationLink(id: string): Promise<string> {
  return getDb().transaction(async (tx) => {
    const locked = await tx.select({ id: invitations.id }).from(invitations).where(eq(invitations.id, id)).for("update");
    if (!locked.length) throw new RsvpError("Invitation not found.", 404);
    const next = token();
    await tx.update(invitations).set({ token: next }).where(eq(invitations.id, id));
    return next;
  });
}

export async function reviewRsvp(id: string, input: { decision: "approve" | "reject"; listVersion: number }) {
  return getDb().transaction(async (tx) => {
    const locked = await tx.select({ id: invitations.id }).from(invitations).where(eq(invitations.id, id)).for("update");
    if (!locked.length) throw new RsvpError("Invitation not found.", 404);
    const [row] = await tx.select().from(invitations).where(eq(invitations.id, id));
    if (row.status !== "pending" || row.listVersion !== input.listVersion) throw new RsvpError("This RSVP changed after it was opened. Reload before reviewing it.", 409);
    await tx.update(invitations).set({ status: input.decision === "approve" ? "confirmed" : "not-approved" }).where(eq(invitations.id, id));
  });
}

export async function saveHostRsvp(id: string, rawInput: unknown) {
  return getDb().transaction(async (tx) => {
    const locked = await tx.select({ id: invitations.id }).from(invitations).where(eq(invitations.id, id)).for("update");
    if (!locked.length) throw new RsvpError("Invitation not found.", 404);
    const [row] = await tx.select().from(invitations).where(eq(invitations.id, id));
    const input = validate(rawInput, row.seatAllowance);
    const oldPeople = await readAttendees(tx, id);
    const changed = oldPeople.length !== input.attendees.length || oldPeople.some((p, i) => p.name !== input.attendees[i].name);
    const status: RsvpStatus = input.attendance === "decline" ? "declined" : changed ? "pending" : row.status;
    const [rsvp] = await tx.select().from(rsvps).where(eq(rsvps.invitationId, id));
    const rsvpId = rsvp?.id ?? randomUUID();
    if (!rsvp) await tx.insert(rsvps).values({ id: rsvpId, invitationId: id });
    await tx.delete(attendees).where(eq(attendees.rsvpId, rsvpId));
    if (input.attendees.length) await tx.insert(attendees).values(input.attendees.map((person) => ({ id: randomUUID(), rsvpId, name: person.name, dietary: person.dietary === "none" || person.dietary === "restriction" ? person.dietary : null, note: person.note ?? null })));
    await tx.update(invitations).set({ status, attendance: input.attendance, listVersion: changed ? row.listVersion + 1 : row.listVersion }).where(eq(invitations.id, id));
  });
}
