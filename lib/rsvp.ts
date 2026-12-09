import { randomBytes, randomUUID } from "node:crypto";
import { asc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { getDb } from "./db";
import { attendees, invitations, rsvps } from "./db/rsvp-schema";
import { guestCanEdit, guestEventDetails } from "./event";
import type { Attendance, GuestInvitation, HostInvitation, RsvpStatus, SetSeatAllowanceAction, TicketPurchase } from "./rsvp-contract";

export class RsvpError extends Error {
  constructor(message: string, readonly status = 400, readonly seatAllowance?: number) {
    super(message);
    this.name = "RsvpError";
  }
}

type InvitationRow = typeof invitations.$inferSelect;
type Person = HostInvitation["attendees"][number];
type Transaction = Pick<ReturnType<typeof getDb>, "select" | "insert" | "update" | "delete">;

function newToken() {
  return randomBytes(32).toString("base64url");
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function parseRsvp(input: unknown, seatAllowance: number, existing: Person[]): { attendance: Attendance; people: Person[]; ticketPurchase: TicketPurchase | null } {
  const { attendance, attendees: submitted, ticketPurchase: submittedPurchase } = record(input);
  if (attendance !== "dinner" && attendance !== "party" && attendance !== "both" && attendance !== "decline") {
    throw new RsvpError("Enter a valid RSVP.");
  }
  if (!Array.isArray(submitted)) throw new RsvpError("Enter a valid RSVP.");
  if (attendance === "decline") {
    if (submitted.length) throw new RsvpError("A declined invitation cannot include guests.");
    return { attendance, people: [], ticketPurchase: null };
  }
  if (!submitted.length) throw new RsvpError("Add at least one guest or decline the invitation.");
  if (submitted.length > seatAllowance) {
    throw new RsvpError(`This invitation allows up to ${seatAllowance} guest${seatAllowance === 1 ? "" : "s"}.`, 400, seatAllowance);
  }

  let ticketPurchase: TicketPurchase | null = null;
  if (attendance === "party" || attendance === "both") {
    if (submittedPurchase !== "guest" && submittedPurchase !== "host") {
      throw new RsvpError("Choose who will buy the after-party tickets for your group.");
    }
    ticketPurchase = submittedPurchase;
  }

  const previous = new Map(existing.map((person) => [person.id, person]));
  const people = submitted.map((entry): Person => {
    const { name: rawName, id, dietary, note } = record(entry);
    const name = typeof rawName === "string" ? rawName.trim() : "";
    if (!name || name.length > 120) throw new RsvpError("Enter a name for each guest.");

    const matchingId = typeof id === "string" ? previous.get(id) : undefined;
    const prior = matchingId?.name === name ? matchingId : undefined;
    if (prior) previous.delete(prior.id);
    const attendeeId = prior?.id ?? randomUUID();

    if (attendance === "party") return { id: attendeeId, name, dietary: prior?.dietary ?? null, note: prior?.note ?? null };
    if (dietary === "keep") {
      if (!prior?.dietary) throw new RsvpError(`Answer the dietary question for ${name}.`);
      return prior;
    }
    if (dietary === "none") return { id: attendeeId, name, dietary, note: null };
    if (dietary !== "restriction") throw new RsvpError("Answer the dietary question for each dinner guest.");
    const restriction = typeof note === "string" ? note.trim() : "";
    if (!restriction) throw new RsvpError("Add a note for each dietary restriction.");
    if (restriction.length > 2000) throw new RsvpError("Dietary notes must be 2,000 characters or fewer.");
    return { id: attendeeId, name, dietary, note: restriction };
  });
  return { attendance, people, ticketPurchase };
}

const personColumns = { id: attendees.id, name: attendees.name, dietary: attendees.dietary, note: attendees.note };

function invitationWithPeople(db: Pick<Transaction, "select">) {
  return db.select({ invitation: invitations, person: personColumns })
    .from(invitations)
    .leftJoin(rsvps, eq(rsvps.invitationId, invitations.id))
    .leftJoin(attendees, eq(attendees.rsvpId, rsvps.id));
}

function project(row: InvitationRow, people: Person[]): GuestInvitation {
  return {
    seatAllowance: row.seatAllowance,
    status: row.status,
    attendance: row.attendance,
    ticketPurchase: row.ticketPurchase,
    attendees: people.map(({ id, name, dietary }) => ({ id, name, hasDietaryAnswer: dietary !== null })),
    canEdit: guestCanEdit(),
    event: guestEventDetails(),
  };
}

function assertLive(row: InvitationRow) {
  if (row.withdrawnAt) throw new RsvpError("This invitation has been withdrawn.", 409);
}

export async function getGuestInvitation(currentToken: string): Promise<GuestInvitation | null> {
  return getDb().transaction(async (tx) => {
    const [locked] = await tx.select({ id: invitations.id, withdrawnAt: invitations.withdrawnAt })
      .from(invitations).where(eq(invitations.token, currentToken)).for("share");
    if (!locked || locked.withdrawnAt) return null;
    const rows = await invitationWithPeople(tx)
      .where(eq(invitations.id, locked.id)).orderBy(attendees.position);
    return project(rows[0].invitation, rows.flatMap(({ person }) => person ? [person] : []));
  });
}

async function lockInvitation(tx: Transaction, where: SQL, missingMessage: string) {
  const [row] = await tx.select().from(invitations).where(where).for("update");
  if (!row) throw new RsvpError(missingMessage, 404);
  return row;
}

function sameList(previous: Person[], next: Person[]) {
  if (previous.length !== next.length) return false;
  const previousNames = previous.map(({ name }) => name).sort();
  return next.map(({ name }) => name).sort().every((name, index) => name === previousNames[index]);
}

function savedStatus(row: InvitationRow, attendance: Attendance, listChanged: boolean): RsvpStatus {
  if (attendance === "decline") return "declined";
  if (row.status === "confirmed" && !listChanged) return "confirmed";
  return "pending";
}

async function saveRsvp(tx: Transaction, row: InvitationRow, rawInput: unknown) {
  const [currentRsvp] = await tx.select().from(rsvps).where(eq(rsvps.invitationId, row.id));
  const oldPeople = currentRsvp
    ? await tx.select(personColumns).from(attendees).where(eq(attendees.rsvpId, currentRsvp.id)).orderBy(attendees.position)
    : [];
  const { attendance, people, ticketPurchase } = parseRsvp(rawInput, row.seatAllowance, oldPeople);
  const listChanged = !sameList(oldPeople, people);
  const status = savedStatus(row, attendance, listChanged);
  const rsvpId = currentRsvp?.id ?? randomUUID();

  if (currentRsvp) await tx.delete(attendees).where(eq(attendees.rsvpId, rsvpId));
  else await tx.insert(rsvps).values({ id: rsvpId, invitationId: row.id });
  if (people.length) {
    await tx.insert(attendees).values(people.map((person, position) => ({ ...person, rsvpId, position })));
  }

  const reopened = row.status === "not-approved" && status === "pending";
  const listVersion = listChanged || reopened ? row.listVersion + 1 : row.listVersion;
  const changes = { status, attendance, ticketPurchase, listVersion, editRevision: row.editRevision + 1 };
  await tx.update(invitations).set(changes).where(eq(invitations.id, row.id));
  return { row: { ...row, ...changes }, people };
}

export async function saveGuestRsvp(currentToken: string, rawInput: unknown): Promise<GuestInvitation> {
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.token, currentToken), "This invitation link is no longer available.");
    if (row.withdrawnAt) throw new RsvpError("This invitation link is no longer available.", 404);
    if (!guestCanEdit()) throw new RsvpError("The RSVP deadline has passed.", 403);
    const saved = await saveRsvp(tx, row, rawInput);
    return project(saved.row, saved.people);
  });
}

const validSeatAllowance = (value: number) => Number.isInteger(value) && value >= 1 && value <= 2_147_483_647;

export async function createInvitation(input: { label: string; seatAllowance: number }): Promise<HostInvitation> {
  const label = typeof input.label === "string" ? input.label.trim() : "";
  const { seatAllowance } = input;
  if (!label || label.length > 120 || !validSeatAllowance(seatAllowance)) {
    throw new RsvpError("Enter an invitation label and a whole number of seats greater than zero.");
  }
  const [row] = await getDb().insert(invitations).values({ label, token: newToken(), seatAllowance }).returning();
  return projectHostInvitation(row, []);
}

function hostWithdrawnAt(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function projectHostInvitation(row: InvitationRow, people: Person[]): HostInvitation {
  return {
    id: row.id,
    label: row.label,
    token: row.token,
    seatAllowance: row.seatAllowance,
    status: row.status,
    attendance: row.attendance,
    ticketPurchase: row.ticketPurchase,
    listVersion: row.listVersion,
    editRevision: row.editRevision,
    withdrawnAt: hostWithdrawnAt(row.withdrawnAt),
    attendees: people,
  };
}

async function loadInvitationAttendees(tx: Pick<Transaction, "select">, invitationId: string): Promise<Person[]> {
  return tx.select(personColumns)
    .from(attendees)
    .innerJoin(rsvps, eq(attendees.rsvpId, rsvps.id))
    .where(eq(rsvps.invitationId, invitationId))
    .orderBy(attendees.position);
}

export async function getHostInvitation(id: string): Promise<HostInvitation | null> {
  const rows = await invitationWithPeople(getDb())
    .where(eq(invitations.id, id))
    .orderBy(attendees.position);
  if (!rows.length) return null;
  return projectHostInvitation(
    rows[0].invitation,
    rows.flatMap(({ person }) => (person ? [person] : [])),
  );
}

export async function listInvitations(options?: { view?: "withdrawn" }): Promise<HostInvitation[]> {
  // `view: "withdrawn"` is withdrawn-only; default (and any other call) is live-only.
  const filter = options?.view === "withdrawn" ? isNotNull(invitations.withdrawnAt) : isNull(invitations.withdrawnAt);
  const rows = await invitationWithPeople(getDb()).where(filter).orderBy(asc(invitations.createdAt), invitations.id, attendees.position);
  const groups = new Map<string, HostInvitation>();
  for (const { invitation, person } of rows) {
    let group = groups.get(invitation.id);
    if (!group) {
      group = projectHostInvitation(invitation, []);
      groups.set(invitation.id, group);
    }
    if (person) group.attendees.push(person);
  }
  return [...groups.values()];
}

async function updateInvitationToken(tx: Transaction, id: string) {
  const row = await lockInvitation(tx, eq(invitations.id, id), "Invitation not found.");
  assertLive(row);
  const token = newToken();
  const [updated] = await tx.update(invitations).set({ token }).where(eq(invitations.id, row.id)).returning();
  return { row: updated, token };
}

export async function replaceInvitationLink(id: string): Promise<string> {
  return getDb().transaction(async (tx) => (await updateInvitationToken(tx, id)).token);
}

export async function replaceHostInvitationLink(id: string): Promise<{ token: string; invitation: HostInvitation }> {
  return getDb().transaction(async (tx) => {
    const { row, token } = await updateInvitationToken(tx, id);
    const people = await loadInvitationAttendees(tx, row.id);
    return { token, invitation: projectHostInvitation(row, people) };
  });
}

export async function reviewRsvp(id: string, input: { decision: "approve" | "reject"; listVersion: number }): Promise<HostInvitation> {
  if (input.decision !== "approve" && input.decision !== "reject") throw new RsvpError("Choose an RSVP decision.");
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.id, id), "Invitation not found.");
    assertLive(row);
    if (row.status !== "pending" || row.listVersion !== input.listVersion) {
      throw new RsvpError("This RSVP changed after it was opened. Reload before reviewing it.", 409);
    }
    const [updated] = await tx.update(invitations).set({
      status: input.decision === "approve" ? "confirmed" : "not-approved",
      editRevision: row.editRevision + 1,
    }).where(eq(invitations.id, row.id)).returning();
    const people = await loadInvitationAttendees(tx, row.id);
    return projectHostInvitation(updated, people);
  });
}

export async function saveHostRsvp(id: string, rawInput: unknown, expectedRevision: number): Promise<HostInvitation> {
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.id, id), "Invitation not found.");
    assertLive(row);
    if (row.editRevision !== expectedRevision) {
      throw new RsvpError("This RSVP changed while you were editing it. The current response has been reloaded.", 409);
    }
    const saved = await saveRsvp(tx, row, rawInput);
    return projectHostInvitation(saved.row, saved.people);
  });
}

export async function setSeatAllowance(input: SetSeatAllowanceAction): Promise<HostInvitation> {
  if (!validSeatAllowance(input.seatAllowance)) {
    throw new RsvpError("Enter a whole number of seats from 1 to 2,147,483,647.");
  }
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.id, input.id), "Invitation not found.");
    assertLive(row);
    if (!Number.isInteger(input.editRevision) || input.editRevision < 0 || row.editRevision !== input.editRevision) {
      throw new RsvpError("This invitation changed while you were editing it. Review the latest state before saving again.", 409);
    }
    const people = await loadInvitationAttendees(tx, row.id);
    if (input.seatAllowance < people.length) {
      throw new RsvpError("The seat allowance cannot be below the attending headcount. Edit the RSVP first.");
    }
    const [updated] = await tx.update(invitations).set({
      seatAllowance: input.seatAllowance,
      editRevision: row.editRevision + 1,
    }).where(eq(invitations.id, row.id)).returning();
    return projectHostInvitation(updated, people);
  });
}

export async function withdrawInvitation(id: string): Promise<HostInvitation> {
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.id, id), "Invitation not found.");
    if (row.withdrawnAt) throw new RsvpError("This invitation is already withdrawn.", 409);
    const [updated] = await tx.update(invitations).set({ withdrawnAt: new Date() }).where(eq(invitations.id, row.id)).returning();
    const people = await loadInvitationAttendees(tx, row.id);
    return projectHostInvitation(updated, people);
  });
}

export async function restoreInvitation(id: string): Promise<HostInvitation> {
  return getDb().transaction(async (tx) => {
    const row = await lockInvitation(tx, eq(invitations.id, id), "Invitation not found.");
    if (!row.withdrawnAt) throw new RsvpError("This invitation is not withdrawn.", 409);
    const [updated] = await tx.update(invitations).set({ withdrawnAt: null }).where(eq(invitations.id, row.id)).returning();
    const people = await loadInvitationAttendees(tx, row.id);
    return projectHostInvitation(updated, people);
  });
}
