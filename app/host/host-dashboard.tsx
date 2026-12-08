"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type {
  Attendance,
  HostInvitation,
  RsvpInput,
  SetSeatAllowanceAction,
  TicketPurchase,
} from "@/lib/rsvp-contract";
import { SignOutButton } from "./sign-out-button";

type GuestDraft = {
  id?: string;
  key: string;
  name: string;
  dietary: "none" | "restriction";
  note: string;
};
type ListView = "live" | "withdrawn";
const statusNames: Record<HostInvitation["status"], string> = {
  unanswered: "Unanswered",
  pending: "Pending approval",
  confirmed: "Confirmed",
  declined: "Declined",
  "not-approved": "Not approved",
};
const attendanceNames: Record<Attendance, string> = {
  dinner: "Dinner only",
  party: "After-party only",
  both: "Dinner and after-party",
  decline: "Decline invitation",
};
const attending = (attendance: Attendance | null) =>
  attendance === "dinner" || attendance === "both";
const partying = (attendance: Attendance | null) =>
  attendance === "party" || attendance === "both";

export function HostDashboard({
  initialInvitations,
  origin,
}: {
  initialInvitations: HostInvitation[];
  origin: string;
}) {
  const router = useRouter();
  const [listView, setListView] = useState<ListView>("live");
  const [invitations, setInvitations] = useState(initialInvitations);
  const [liveInvitations, setLiveInvitations] = useState(initialInvitations);
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState("2");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    let active = true;
    void import("@ui-sdk/react/agent").then(({ createAgent }) => {
      if (!active) return;
      (window as Window & { createUiAgent?: typeof createAgent }).createUiAgent = createAgent;
    });
    return () => {
      active = false;
      delete (window as Window & { createUiAgent?: unknown }).createUiAgent;
    };
  }, []);

  async function readInvitations(include?: "withdrawn"): Promise<HostInvitation[]> {
    const path = include === "withdrawn" ? "/host/api?include=withdrawn" : "/host/api";
    const response = await fetch(path, { cache: "no-store" });
    if (response.status === 401) router.replace("/host/sign-in");
    if (!response.ok)
      throw new Error("Could not load the latest guest list. Try again.");
    return response.json();
  }

  async function refreshLists(view: ListView = listView) {
    const live = await readInvitations();
    setLiveInvitations(live);
    if (view === "withdrawn") {
      setInvitations(await readInvitations("withdrawn"));
    } else {
      setInvitations(live);
    }
  }

  async function loadInvitation(id: string) {
    setMessage("");
    try {
      const current = await readInvitations();
      return current.find((item) => item.id === id) ?? null;
    } catch {
      setMessage("Could not load the current RSVP. Try again.");
      return null;
    }
  }

  async function mutate(payload: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/host/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) router.replace("/host/sign-in");
        if (response.status === 409) await refreshLists();
        throw new Error(body.error ?? "Could not update the invitation.");
      }
      await refreshLists();
      return body;
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update the invitation.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function switchListView(next: ListView) {
    if (next === listView) return;
    setBusy(true);
    setMessage("");
    try {
      await refreshLists(next);
      setListView(next);
    } catch {
      setMessage("Could not load the latest guest list. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const created = await mutate({
      action: "create",
      label,
      seatAllowance: Number(seats),
    });
    if (created) {
      setLabel("");
      setMessage("Invitation created.");
    }
  }

  async function copyText(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(success);
    } catch {
      setMessage(
        "Clipboard access is unavailable. Copy the text shown on screen.",
      );
    }
  }

  async function copyCatering() {
    setBusy(true);
    setMessage("");
    const viewingLive = listView === "live";
    const summary = readInvitations().then((current) => {
      setLiveInvitations(current);
      if (viewingLive) setInvitations(current);
      return cateringSummary(current);
    });
    try {
      if (typeof ClipboardItem === "function" && navigator.clipboard?.write) {
        // WebKit needs the clipboard write to start before the network request resolves.
        const text = summary.then(
          (value) => new Blob([value], { type: "text/plain" }),
        );
        void text.catch(() => {});
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": text }),
        ]);
      } else {
        await navigator.clipboard.writeText(await summary);
      }
      setMessage("Catering summary copied.");
    } catch {
      try {
        await summary;
        setMessage(
          "Clipboard access is unavailable. Copy the latest summary shown on screen.",
        );
      } catch {
        setMessage("Could not load the latest guest list. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  const confirmed = liveInvitations.filter((item) => item.status === "confirmed");
  const dinner = confirmed.flatMap((item) =>
    attending(item.attendance) ? item.attendees : [],
  );
  const party = confirmed.flatMap((item) =>
    partying(item.attendance) ? item.attendees : [],
  );
  const both = confirmed.flatMap((item) =>
    item.attendance === "both" ? item.attendees : [],
  );
  const catering = cateringSummary(liveInvitations);
  const withdrawnView = listView === "withdrawn";

  return (
    <main className="host-dashboard">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-kicker">December 31, 2026 · Panama</p>
          <h1>Host dashboard</h1>
        </div>
        <SignOutButton />
      </header>
      <section
        className="dashboard-summary"
        aria-label="Confirmed attendance counts"
      >
        <div>
          <span>Dinner</span>
          <strong>{dinner.length}</strong>
          <small>Dinner only + both</small>
        </div>
        <div>
          <span>After-party</span>
          <strong>{party.length}</strong>
          <small>Party only + both</small>
        </div>
        <div>
          <span>Both</span>
          <strong>{both.length}</strong>
          <small>Counted in each total</small>
        </div>
        <div className="catering-card">
          <div>
            <span>Catering summary</span>
            <small>Confirmed dinner guests and named dietary notes</small>
          </div>
          <Button onClick={copyCatering} disabled={busy}>
            Copy summary
          </Button>
          <pre>{catering}</pre>
        </div>
        <div className="attendance-regions">
          <AttendanceRegion
            name="Dinner only"
            people={confirmed.flatMap((item) =>
              item.attendance === "dinner" ? item.attendees : [],
            )}
          />
          <AttendanceRegion
            name="After-party only"
            people={confirmed.flatMap((item) =>
              item.attendance === "party" ? item.attendees : [],
            )}
          />
          <AttendanceRegion name="Both" people={both} />
        </div>
      </section>
      {!withdrawnView && (
        <section className="invitation-create">
          <div>
            <h2>Create a private link</h2>
          </div>
          <form onSubmit={create}>
            <label>
              Invitation label
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                required
                maxLength={120}
                placeholder="The Rivera family"
              />
            </label>
            <label>
              Seats
              <input
                type="number"
                min="1"
                step="1"
                value={seats}
                onChange={(event) => setSeats(event.target.value)}
                required
              />
            </label>
            <Button type="submit" disabled={busy}>
              Create invitation
            </Button>
          </form>
        </section>
      )}
      {message && (
        <p className="dashboard-message" role="status">
          {message}
        </p>
      )}
      <section className="invitation-list" aria-label="Invitations">
        <div className="section-heading">
          <div>
            <h2>
              {withdrawnView ? "Withdrawn invitations" : "Invitations"}{" "}
              <span>{invitations.length}</span>
            </h2>
          </div>
          <SegmentedControl
            aria-label="Invitation list"
            value={listView}
            onValueChange={(value) => {
              if (value === "live" || value === "withdrawn") void switchListView(value);
            }}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="live" disabled={busy}>
              Live
            </SegmentedControlItem>
            <SegmentedControlItem value="withdrawn" disabled={busy}>
              Withdrawn
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
        {invitations.length === 0 ? (
          <p className="empty-state">
            {withdrawnView
              ? "No withdrawn invitations yet."
              : "Your invitations will appear here."}
          </p>
        ) : (
          invitations.map((invitation) => (
            <InvitationCard
              key={`${invitation.id}-${invitation.editRevision}-${listView}`}
              invitation={invitation}
              origin={origin}
              busy={busy}
              withdrawn={withdrawnView}
              mutate={mutate}
              copyText={copyText}
              loadInvitation={loadInvitation}
            />
          ))
        )}
      </section>
    </main>
  );
}

function cateringSummary(invitations: HostInvitation[]) {
  const dinner = invitations
    .filter((item) => item.status === "confirmed" && attending(item.attendance))
    .flatMap((item) => item.attendees);
  return [
    `New Year’s Eve dinner — ${dinner.length} confirmed guest${dinner.length === 1 ? "" : "s"}`,
    ...dinner
      .filter((guest) => guest.dietary === "restriction" && guest.note)
      .map((guest) => `${guest.name}: ${guest.note}`),
  ].join("\n");
}

function AttendanceRegion({
  name,
  people,
}: {
  name: string;
  people: HostInvitation["attendees"];
}) {
  return (
    <section aria-label={name} className="attendance-region">
      <h2>{name}</h2>
      {people.length ? (
        <ul>
          {people.map((person) => (
            <li key={person.id}>{person.name}</li>
          ))}
        </ul>
      ) : (
        <p>No confirmed guests</p>
      )}
    </section>
  );
}

function InvitationCard({
  invitation,
  origin,
  busy,
  withdrawn,
  mutate,
  copyText,
  loadInvitation,
}: {
  invitation: HostInvitation;
  busy: boolean;
  withdrawn: boolean;
  origin: string;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  copyText: (text: string, success: string) => Promise<void>;
  loadInvitation: (id: string) => Promise<HostInvitation | null>;
}) {
  const [guests, setGuests] = useState<GuestDraft[]>(() =>
    draftGuests(invitation),
  );
  const [attendance, setAttendance] = useState<Attendance>(
    invitation.attendance ?? "dinner",
  );
  const [ticketPurchase, setTicketPurchase] = useState<TicketPurchase | "">(invitation.ticketPurchase ?? "");
  const [snapshot, setSnapshot] = useState(invitation);
  const [editOpen, setEditOpen] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [allowanceDraft, setAllowanceDraft] = useState<{ value: string; editRevision: number } | null>(null);
  const allowanceTrigger = useRef<HTMLButtonElement>(null);
  const nextDraft = useRef(1);
  const link = `${origin}/i/${invitation.token}`;
  const allowanceEditor =
    allowanceDraft && allowanceDraft.editRevision === invitation.editRevision
      ? allowanceDraft
      : null;
  const payloadFor = (
    nextAttendance: Attendance,
    people: GuestDraft[],
  ): RsvpInput => ({
    attendance: nextAttendance,
    ticketPurchase: partying(nextAttendance) ? ticketPurchase || null : null,
    attendees:
      nextAttendance === "decline"
        ? []
        : people.map(({ id, name, dietary, note }) => ({
            id,
            name,
            dietary: nextAttendance === "party" ? undefined : dietary,
            note: dietary === "restriction" ? note : undefined,
          })),
  });
  const save = async () =>
    mutate({
      action: "save",
      id: invitation.id,
      editRevision: snapshot.editRevision,
      input: payloadFor(attendance, guests),
    });
  const review = (decision: "approve" | "reject") =>
    mutate({
      action: "review",
      id: invitation.id,
      decision,
      listVersion: invitation.listVersion,
    });
  const rotate = async () => {
    const result = (await mutate({
      action: "replace-link",
      id: invitation.id,
    })) as { token?: string } | null;
    if (result?.token)
      await copyText(
        `${origin}/i/${result.token}`,
        "New invitation link copied. The previous link no longer works.",
      );
  };
  function addGuest() {
    const guest: GuestDraft = {
      key: `draft-${nextDraft.current++}`,
      name: "",
      dietary: "none",
      note: "",
    };
    setGuests((current) => [...current, guest]);
  }

  return (
    <article className="invitation-card">
      <header className="invitation-title">
        <div>
          <h3>{invitation.label}</h3>
          <p>
            {invitation.seatAllowance} seat
            {invitation.seatAllowance === 1 ? "" : "s"} ·{" "}
            <span className={`status status-${invitation.status}`}>
              {statusNames[invitation.status]}
            </span>
            {withdrawn ? " · Withdrawn" : null}
          </p>
        </div>
        <div className="card-actions">
          {!withdrawn && (
            <>
              <Button
                onClick={() => copyText(link, "Invitation link copied.")}
                disabled={busy}
              >
                Copy link
              </Button>
              <Button onClick={rotate} disabled={busy}>
                Replace link
              </Button>
              <Button
                onClick={() => mutate({ action: "withdraw", id: invitation.id })}
                disabled={busy}
              >
                Withdraw
              </Button>
            </>
          )}
          {withdrawn && (
            <Button
              onClick={() => mutate({ action: "restore", id: invitation.id })}
              disabled={busy}
            >
              Restore
            </Button>
          )}
        </div>
      </header>
      {!withdrawn && <p className="invitation-url">{link}</p>}
      {!withdrawn && (
        <Button
          ref={allowanceTrigger}
          disabled={busy || loadingDraft || allowanceEditor !== null}
          onClick={async () => {
            setLoadingDraft(true);
            const latest = await loadInvitation(invitation.id);
            setLoadingDraft(false);
            if (latest) setAllowanceDraft({ value: String(latest.seatAllowance), editRevision: latest.editRevision });
          }}
        >
          Edit seat allowance
        </Button>
      )}
      {allowanceEditor && (
        <form
          className="seat-allowance-editor"
          onSubmit={async (event) => {
            event.preventDefault();
            const result = await mutate({
              action: "set-seat-allowance",
              id: invitation.id,
              seatAllowance: Number(allowanceEditor.value),
              editRevision: allowanceEditor.editRevision,
            } satisfies SetSeatAllowanceAction);
            if (result) setAllowanceDraft(null);
          }}
        >
          <Field>
            <FieldLabel>Seat allowance</FieldLabel>
            <Input
              type="number"
              min={1}
              max={2_147_483_647}
              step={1}
              required
              autoFocus
              disabled={busy}
              value={allowanceEditor.value}
              onValueChange={(value) => setAllowanceDraft({ ...allowanceEditor, value })}
            />
          </Field>
          <div className="review-actions">
            <Button type="submit" disabled={busy}>Save</Button>
            <Button
              disabled={busy}
              onClick={() => {
                setAllowanceDraft(null);
                requestAnimationFrame(() => allowanceTrigger.current?.focus());
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {invitation.attendance && invitation.attendance !== "decline" && (
        <div className="response-detail">
          <p>
            <strong>Attendance:</strong>{" "}
            {attendanceNames[invitation.attendance]}
          </p>
          {partying(invitation.attendance) && <p><strong>After-party tickets:</strong>{" "}{invitation.ticketPurchase === "host" ? `Host to buy for ${invitation.attendees.length} guests` : invitation.ticketPurchase === "guest" ? "Guests buying their own" : "Not answered"}</p>}
          <ul>
            {invitation.attendees.map((person) => (
              <li key={person.id}>
                <strong>{person.name}</strong>
                {person.dietary === "restriction" ? (
                  <span> · {person.note}</span>
                ) : person.dietary === "none" ? (
                  <span> · No dietary restrictions</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!withdrawn && invitation.status === "pending" && (
        <div className="review-actions">
          <Button onClick={() => review("approve")} disabled={busy}>
            Approve reviewed list
          </Button>
          <Button onClick={() => review("reject")} disabled={busy}>
            Mark not approved
          </Button>
        </div>
      )}
      {!withdrawn && (
        <details className="host-edit" open={editOpen}>
          <summary
            onClick={async (event) => {
              event.preventDefault();
              if (busy || loadingDraft) return;
              if (editOpen) {
                setEditOpen(false);
                return;
              }
              setLoadingDraft(true);
              const latest = await loadInvitation(invitation.id);
              setLoadingDraft(false);
              if (latest) {
                setSnapshot(latest);
                setGuests(draftGuests(latest));
                setAttendance(latest.attendance ?? "dinner");
                setTicketPurchase(latest.ticketPurchase ?? "");
                setEditOpen(true);
              }
            }}
          >
            Edit or cancel RSVP
          </summary>
          <div className="edit-controls">
            <label>
              Attendance
              <select
                value={attendance}
                onChange={(event) =>
                  setAttendance(event.target.value as Attendance)
                }
              >
                {Object.entries(attendanceNames).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {partying(attendance) && (
              <label>
                After-party tickets
                <select value={ticketPurchase} onChange={(event) => setTicketPurchase(event.target.value as TicketPurchase | "")}>
                  <option value="">Choose who will buy tickets</option>
                  <option value="guest">Guests buying their own</option>
                  <option value="host">Host to buy for the group</option>
                </select>
              </label>
            )}
            {attendance !== "decline" && (
              <div className="guest-editor">
                {guests.map((guest, index) => (
                  <fieldset key={guest.key}>
                    <legend>Guest {index + 1}</legend>
                    <label>
                      Full name
                      <input
                        aria-label={`Guest ${index + 1} name`}
                        value={guest.name}
                        onChange={(event) =>
                          setGuests((current) =>
                            current.map((item) =>
                              item.key === guest.key
                                ? { ...item, name: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                    {attendance !== "party" && (
                      <>
                        <label>
                          Dietary answer
                          <select
                            aria-label={`Guest ${index + 1} dietary answer`}
                            value={guest.dietary}
                            onChange={(event) =>
                              setGuests((current) =>
                                current.map((item) =>
                                  item.key === guest.key
                                    ? {
                                        ...item,
                                        dietary: event.target
                                          .value as GuestDraft["dietary"],
                                      }
                                    : item,
                                ),
                              )
                            }
                          >
                            <option value="none">No restrictions</option>
                            <option value="restriction">
                              Has a restriction or allergy
                            </option>
                          </select>
                        </label>
                        {guest.dietary === "restriction" && (
                          <label>
                            Dietary note
                            <textarea
                              aria-label={`Guest ${index + 1} dietary note`}
                              value={guest.note}
                              onChange={(event) =>
                                setGuests((current) =>
                                  current.map((item) =>
                                    item.key === guest.key
                                      ? { ...item, note: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </label>
                        )}
                      </>
                    )}
                    {guests.length > 1 && (
                      <Button
                        onClick={() =>
                          setGuests((current) =>
                            current.filter((item) => item.key !== guest.key),
                          )
                        }
                      >
                        Remove guest
                      </Button>
                    )}
                  </fieldset>
                ))}
                {guests.length < invitation.seatAllowance && (
                  <Button onClick={addGuest}>Add guest</Button>
                )}
              </div>
            )}
            <div className="review-actions">
              <Button onClick={save} disabled={busy}>
                Save host changes
              </Button>
              {snapshot.status !== "declined" && snapshot.attendance !== null && (
                <Button
                  disabled={busy}
                  onClick={() => {
                    void mutate({
                      action: "save",
                      id: invitation.id,
                      editRevision: snapshot.editRevision,
                      input: { attendance: "decline", attendees: [] },
                    });
                  }}
                >
                  Cancel RSVP
                </Button>
              )}
            </div>
          </div>
        </details>
      )}
    </article>
  );
}

function draftGuests(invitation: HostInvitation): GuestDraft[] {
  return invitation.attendees.length
    ? invitation.attendees.map((guest) => ({
        ...guest,
        key: guest.id,
        dietary: guest.dietary ?? "none",
        note: guest.note ?? "",
      }))
    : [{ key: "draft-0", name: "", dietary: "none", note: "" }];
}
