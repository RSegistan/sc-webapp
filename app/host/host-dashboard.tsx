"use client";

import { Button } from "@ui-sdk/react/button";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Attendance, HostInvitation, RsvpInput } from "@/lib/rsvp-contract";
import { SignOutButton } from "./sign-out-button";

type GuestDraft = { id?: string; key: string; name: string; dietary: "none" | "restriction"; note: string };
const statusNames: Record<HostInvitation["status"], string> = {
  unanswered: "Unanswered", pending: "Pending approval", confirmed: "Confirmed", declined: "Declined", "not-approved": "Not approved",
};
const attending = (attendance: Attendance | null) => attendance === "dinner" || attendance === "both";
const partying = (attendance: Attendance | null) => attendance === "party" || attendance === "both";

export function HostDashboard({ initialInvitations }: { initialInvitations: HostInvitation[] }) {
  const router = useRouter();
  const [invitations, setInvitations] = useState(initialInvitations);
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState("2");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/host/api", { cache: "no-store" });
    if (response.status === 401) { router.replace("/host/sign-in"); return; }
    if (response.ok) setInvitations(await response.json());
  }

  async function loadInvitation(id: string) {
    const response = await fetch("/host/api", { cache: "no-store" });
    if (response.status === 401) { router.replace("/host/sign-in"); return null; }
    if (!response.ok) return null;
    const current: HostInvitation[] = await response.json();
    return current.find((item) => item.id === id) ?? null;
  }

  async function mutate(payload: Record<string, unknown>) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/host/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 409) await refresh();
        throw new Error(body.error ?? "Could not update the invitation.");
      }
      await refresh();
      return body;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the invitation.");
      return null;
    } finally { setBusy(false); }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const created = await mutate({ action: "create", label, seatAllowance: Number(seats) });
    if (created) { setLabel(""); setMessage("Invitation created."); }
  }

  async function copyText(text: string, success: string) {
    try { await navigator.clipboard.writeText(text); setMessage(success); }
    catch { setMessage("Clipboard access is unavailable. Copy the text shown on screen."); }
  }

  async function copyCatering() {
    const fallback = cateringSummary(invitations);
    try {
      const response = await fetch("/host/api", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load the latest guest list.");
      const current: HostInvitation[] = await response.json();
      await navigator.clipboard.writeText(cateringSummary(current));
      setMessage("Catering summary copied.");
    } catch {
      try {
        await navigator.clipboard.writeText(fallback);
        setMessage("Could not refresh the guest list. Copied the summary currently shown on screen.");
      } catch {
        setMessage("Clipboard access is unavailable. Copy the summary shown on screen.");
      }
    }
  }

  const confirmed = invitations.filter((item) => item.status === "confirmed");
  const dinner = confirmed.flatMap((item) => attending(item.attendance) ? item.attendees : []);
  const party = confirmed.flatMap((item) => partying(item.attendance) ? item.attendees : []);
  const both = confirmed.flatMap((item) => item.attendance === "both" ? item.attendees : []);
  const catering = cateringSummary(invitations);

  return <main className="host-dashboard">
    <header className="dashboard-header">
      <div><p className="dashboard-kicker">December 31, 2026 · Panama</p><h1>Host dashboard</h1><p>Manage private invitations and the current confirmed guest list.</p></div>
      <SignOutButton />
    </header>
    <section className="dashboard-summary" aria-label="Confirmed attendance counts">
      <div><span>Dinner</span><strong>{dinner.length}</strong><small>Dinner only + both</small></div>
      <div><span>After-party</span><strong>{party.length}</strong><small>Party only + both</small></div>
      <div><span>Both</span><strong>{both.length}</strong><small>Counted in each total</small></div>
      <div className="catering-card"><div><span>Catering summary</span><small>Confirmed dinner guests and named dietary notes</small></div><Button onClick={copyCatering}>Copy summary</Button><pre>{catering}</pre></div>
      <div className="attendance-regions">
        <AttendanceRegion name="Dinner only" people={confirmed.flatMap((item) => item.attendance === "dinner" ? item.attendees : [])} />
        <AttendanceRegion name="After-party only" people={confirmed.flatMap((item) => item.attendance === "party" ? item.attendees : [])} />
        <AttendanceRegion name="Both" people={both} />
      </div>
    </section>
    <section className="invitation-create">
      <div><p className="dashboard-kicker">New invitation</p><h2>Create a private link</h2></div>
      <form onSubmit={create}>
        <label>Invitation label<input value={label} onChange={(event) => setLabel(event.target.value)} required maxLength={120} placeholder="The Rivera family" /></label>
        <label>Seats<input type="number" min="1" step="1" value={seats} onChange={(event) => setSeats(event.target.value)} required /></label>
        <Button type="submit" disabled={busy}>Create invitation</Button>
      </form>
    </section>
    {message && <p className="dashboard-message" role="status">{message}</p>}
    <section className="invitation-list" aria-label="Invitations">
      <div className="section-heading"><div><p className="dashboard-kicker">Guest list</p><h2>Invitations <span>{invitations.length}</span></h2></div></div>
      {invitations.length === 0 ? <p className="empty-state">Your invitations will appear here.</p> : invitations.map((invitation) => <InvitationCard key={`${invitation.id}-${invitation.editRevision}`} invitation={invitation} busy={busy} mutate={mutate} copyText={copyText} loadInvitation={loadInvitation} />)}
    </section>
  </main>;
}

function cateringSummary(invitations: HostInvitation[]) {
  const dinner = invitations.filter((item) => item.status === "confirmed" && attending(item.attendance)).flatMap((item) => item.attendees);
  return [
    `New Year’s Eve dinner — ${dinner.length} confirmed guest${dinner.length === 1 ? "" : "s"}`,
    ...dinner.filter((guest) => guest.dietary === "restriction" && guest.note).map((guest) => `${guest.name}: ${guest.note}`),
  ].join("\n");
}

function AttendanceRegion({ name, people }: { name: string; people: HostInvitation["attendees"] }) {
  return <section aria-label={name} className="attendance-region"><h2>{name}</h2>{people.length ? <ul>{people.map((person) => <li key={person.id}>{person.name}</li>)}</ul> : <p>No confirmed guests</p>}</section>;
}

function InvitationCard({ invitation, busy, mutate, copyText, loadInvitation }: {
  invitation: HostInvitation; busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  copyText: (text: string, success: string) => Promise<void>;
  loadInvitation: (id: string) => Promise<HostInvitation | null>;
}) {
  const [guests, setGuests] = useState<GuestDraft[]>(draftGuests(invitation));
  const [attendance, setAttendance] = useState<Attendance>(invitation.attendance ?? "dinner");
  const [snapshot, setSnapshot] = useState(invitation);
  const [editOpen, setEditOpen] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const link = `/i/${invitation.token}`;
  const payloadFor = (nextAttendance: Attendance, people: GuestDraft[]): RsvpInput => ({
    attendance: nextAttendance,
    attendees: nextAttendance === "decline" ? [] : people.map(({ id, name, dietary, note }) => ({ id, name, dietary: nextAttendance === "party" ? undefined : dietary, note: dietary === "restriction" ? note : undefined })),
  });
  const save = async () => mutate({ action: "save", id: invitation.id, editRevision: snapshot.editRevision, input: payloadFor(attendance, guests) });
  const review = (decision: "approve" | "reject") => mutate({ action: "review", id: invitation.id, decision, listVersion: invitation.listVersion });
  const rotate = async () => { const result = await mutate({ action: "replace-link", id: invitation.id }) as { token?: string } | null; if (result?.token) await copyText(`${window.location.origin}/i/${result.token}`, "New invitation link copied. The previous link no longer works."); };

  return <article className="invitation-card">
    <header className="invitation-title"><div><h3>{invitation.label}</h3><p>{invitation.seatAllowance} seat{invitation.seatAllowance === 1 ? "" : "s"} · <span className={`status status-${invitation.status}`}>{statusNames[invitation.status]}</span></p></div><div className="card-actions"><Button onClick={() => copyText(`${window.location.origin}${link}`, "Invitation link copied.")}>Copy link</Button><Button onClick={rotate} disabled={busy}>Replace link</Button></div></header>
    <p className="invitation-url">{link}</p>
    {invitation.status !== "unanswered" && invitation.status !== "declined" && <div className="response-detail"><p><strong>Attendance:</strong> {invitation.attendance}</p><ul>{invitation.attendees.map((person) => <li key={person.id}><strong>{person.name}</strong>{person.dietary === "restriction" ? <span> · {person.note}</span> : person.dietary === "none" ? <span> · No dietary restrictions</span> : null}</li>)}</ul></div>}
    {invitation.status === "pending" && <div className="review-actions"><Button onClick={() => review("approve")} disabled={busy}>Approve reviewed list</Button><Button onClick={() => review("reject")} disabled={busy}>Mark not approved</Button></div>}
    <details className="host-edit" open={editOpen}>
      <summary onClick={async (event) => {
        event.preventDefault();
        if (editOpen) { setEditOpen(false); return; }
        setLoadingDraft(true);
        const latest = await loadInvitation(invitation.id);
        setLoadingDraft(false);
        if (latest) { setSnapshot(latest); setGuests(draftGuests(latest)); setAttendance(latest.attendance ?? "dinner"); setEditOpen(true); }
      }}>Edit or cancel RSVP</summary>
      <div className="edit-controls">{loadingDraft ? <p role="status">Loading the current RSVP…</p> : <><label>Attendance<select value={attendance} onChange={(event) => setAttendance(event.target.value as Attendance)}><option value="dinner">Dinner only</option><option value="party">After-party only</option><option value="both">Dinner and after-party</option><option value="decline">Decline invitation</option></select></label>
        {attendance !== "decline" && <div className="guest-editor">{guests.map((guest, index) => <fieldset key={guest.key}><legend>Guest {index + 1}</legend><label>Full name<input aria-label={`Guest ${index + 1} name`} value={guest.name} onChange={(event) => setGuests((current) => current.map((item) => item.key === guest.key ? { ...item, name: event.target.value } : item))} /></label>{attendance !== "party" && <><label>Dietary answer<select aria-label={`Guest ${index + 1} dietary answer`} value={guest.dietary} onChange={(event) => setGuests((current) => current.map((item) => item.key === guest.key ? { ...item, dietary: event.target.value as GuestDraft["dietary"] } : item))}><option value="none">No restrictions</option><option value="restriction">Has a restriction or allergy</option></select></label>{guest.dietary === "restriction" && <label>Dietary note<textarea aria-label={`Guest ${index + 1} dietary note`} value={guest.note} onChange={(event) => setGuests((current) => current.map((item) => item.key === guest.key ? { ...item, note: event.target.value } : item))} /></label>}</>}{guests.length > 1 && <Button onClick={() => setGuests((current) => current.filter((item) => item.key !== guest.key))}>Remove guest</Button>}</fieldset>)}
          {guests.length < invitation.seatAllowance && <Button onClick={() => setGuests((current) => [...current, { key: crypto.randomUUID(), name: "", dietary: "none", note: "" }])}>Add guest</Button>}
        </div>}
        <div className="review-actions"><Button onClick={save} disabled={busy}>Save host changes</Button>{snapshot.status !== "declined" && snapshot.attendance !== null && <Button onClick={() => { setAttendance("decline"); void mutate({ action: "save", id: invitation.id, editRevision: snapshot.editRevision, input: { attendance: "decline", attendees: [] } }); }}>Cancel RSVP</Button>}</div>
      </>}</div>
    </details>
  </article>;
}

function draftGuests(invitation: HostInvitation): GuestDraft[] {
  return invitation.attendees.length
    ? invitation.attendees.map((guest) => ({ ...guest, key: guest.id, dietary: guest.dietary ?? "none", note: guest.note ?? "" }))
    : [{ key: crypto.randomUUID(), name: "", dietary: "none", note: "" }];
}
