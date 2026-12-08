"use client";

import { useRef, useState, type FormEvent } from "react";
import type {
  Attending,
  AttendeeInput,
  GuestInvitation,
  RsvpInput,
  TicketPurchase,
} from "@/lib/rsvp-contract";

type GuestRow = {
  key: string;
  saved?: GuestInvitation["attendees"][number];
  name: string;
  dietary: NonNullable<AttendeeInput["dietary"]> | "";
  note: string;
};

const attendanceLabels: Record<Attending, string> = {
  dinner: "Dinner only",
  party: "After-party only",
  both: "Dinner and after-party",
};

const statusCopy: Record<
  GuestInvitation["status"],
  { title: string; detail: string }
> = {
  unanswered: { title: "No response received", detail: "" },
  pending: {
    title: "Pending approval",
    detail: "The host will review your RSVP.",
  },
  confirmed: {
    title: "Confirmed",
    detail: "The host has approved your guest list.",
  },
  declined: {
    title: "Declined",
    detail: "Your group is down as unable to attend.",
  },
  "not-approved": {
    title: "Not approved",
    detail: "You can revise your RSVP before the deadline.",
  },
};

// Rows can only outnumber the allowance after a host lowers it while the form is open.
function overAllowance(seatAllowance: number) {
  return `This invitation now allows up to ${seatAllowance} ${seatAllowance === 1 ? "guest" : "guests"}. Remove guests from your list to continue.`;
}

function draftRow(key: string): GuestRow {
  return { key, name: "", dietary: "", note: "" };
}

function initialRows(invitation: GuestInvitation): GuestRow[] {
  if (!invitation.attendees.length) return [draftRow("draft-0")];
  return invitation.attendees.map((attendee) => ({
    key: attendee.id,
    saved: attendee,
    name: attendee.name,
    dietary: attendee.hasDietaryAnswer ? "keep" : "",
    note: "",
  }));
}

export function GuestRsvp({
  invitation: initialInvitation,
  token,
}: {
  invitation: GuestInvitation;
  token: string;
}) {
  const [invitation, setInvitation] = useState(initialInvitation);
  const [attendance, setAttendance] = useState<Attending | "">("");
  const [ticketPurchase, setTicketPurchase] = useState<TicketPurchase | "">(initialInvitation.ticketPurchase ?? "");
  const [rows, setRows] = useState(() => initialRows(initialInvitation));
  const [editing, setEditing] = useState(
    initialInvitation.status === "unanswered",
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const nextDraft = useRef(1);
  const summary = !invitation.canEdit
    ? "closed"
    : editing
      ? "form"
      : "response";

  function beginEdit() {
    setAttendance(
      invitation.attendance === "decline" ? "" : (invitation.attendance ?? ""),
    );
    setTicketPurchase(invitation.ticketPurchase ?? "");
    setRows(initialRows(invitation));
    setError("");
    setConfirmCancel(false);
    setEditing(true);
    heading.current?.focus();
  }

  function showResponse(next: GuestInvitation) {
    setInvitation(next);
    setEditing(false);
    setConfirmCancel(false);
    setError("");
    heading.current?.focus();
  }

  async function save(input: RsvpInput) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/invitations/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          cache: "no-store",
        },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (response.status === 403 && body?.invitation) {
          showResponse(body.invitation);
          return;
        }
        // The host may have lowered the allowance while this page was open; keep the rows for correction.
        if (typeof body?.seatAllowance === "number") {
          setInvitation((current) => ({ ...current, seatAllowance: body.seatAllowance }));
          setError(overAllowance(body.seatAllowance));
          return;
        }
        setError(
          typeof body?.error === "string"
            ? body.error
            : "Unable to save your RSVP. Try again.",
        );
        return;
      }
      showResponse(await response.json());
    } catch {
      setError("Unable to save your RSVP. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attendance) return setError("Choose what your group will attend.");
    if (attendance !== "dinner" && !ticketPurchase)
      return setError("Choose who will buy the after-party tickets for your group.");
    const cleaned = rows.map((row) => ({ ...row, name: row.name.trim() }));
    if (cleaned.some((row) => !row.name))
      return setError("Enter a full name for each guest.");
    if (cleaned.length > invitation.seatAllowance)
      return setError(overAllowance(invitation.seatAllowance));
    if (attendance !== "party" && cleaned.some((row) => !row.dietary))
      return setError("Answer the dietary question for each dinner guest.");
    if (
      attendance !== "party" &&
      cleaned.some((row) => row.dietary === "restriction" && !row.note.trim())
    )
      return setError(
        "Enter the dietary details for each restriction or allergy.",
      );
    const attendees: AttendeeInput[] = cleaned.map(
      ({ saved, name, dietary, note }) => ({
        id: saved?.id,
        name,
        dietary: attendance === "party" ? undefined : dietary || undefined,
        ...(dietary === "restriction" && attendance !== "party"
          ? { note: note.trim() }
          : {}),
      }),
    );
    void save({ attendance, attendees, ticketPurchase: attendance === "dinner" ? null : ticketPurchase || null });
  }

  function decline() {
    void save({ attendance: "decline", attendees: [] });
  }

  function addGuest() {
    const draft = draftRow(`draft-${nextDraft.current++}`);
    setRows((current) => [...current, draft]);
  }

  const responseStatus = statusCopy[invitation.status];
  const responseAttendance =
    invitation.attendance === "decline" ? null : invitation.attendance;

  return (
    <main className="guest-page">
      <article className="invitation">
        <header className="hero">
          <div className="hero-inner">
            <h1>New Year&apos;s Eve</h1>
            <div className="hero-summary">
              <div>
                <hr className="date-rule" />
                <p>
                  <time dateTime="2026-12-31">Thursday, December 31, 2026</time>
                  <span>Panama City</span>
                </p>
              </div>
              <a className="action primary" href="#rsvp">
                RSVP
              </a>
            </div>
          </div>
        </header>

        <section className="schedule" aria-label="Schedule">
          <div className="event">
            <h2 className="event-name">Dinner</h2>
            <p className="event-time">
              Dec 31 · <time dateTime="2026-12-31T19:30:00-05:00">7:30</time>–
              <time dateTime="2026-12-31T23:00:00-05:00">11:00 p.m.</time>
            </p>
            <p>Dinner will be catered.</p>
          </div>
          <div className="event">
            <h2 className="event-name">After-party</h2>
            <p className="event-time">
              <time dateTime="2026-12-31T23:00:00-05:00">
                Dec 31, 11:00 p.m.
              </time>{" "}
              to{" "}
              <time dateTime="2027-01-01T03:00:00-05:00">Jan 1, 3:00 a.m.</time>
            </p>
            <p>{invitation.event.afterParty.name} at {invitation.event.afterParty.venue}</p>
            <a href={invitation.event.afterParty.directionsUrl} target="_blank" rel="noreferrer">Open after-party map</a>
            <p>Tickets are required. Tell us below who will buy them for your group.</p>
            <p>Head home whenever you&apos;d like.</p>
          </div>
        </section>

        <dl className="details">
          <div>
            <dt>Dinner venue</dt>
            <dd>
              {invitation.event.venue}
              <br />
              <a
                href={invitation.event.directionsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open map
              </a>
            </dd>
          </div>
          <div>
            <dt>Dress code</dt>
            <dd>Formal evening attire</dd>
          </div>
          <div>
            <dt>What to bring</dt>
            <dd>
              Bring whatever you&apos;d like to drink.
              <br />
              We will provide glassware, coolers, etc.
            </dd>
          </div>
        </dl>

        <section id="rsvp" className="response" aria-labelledby="rsvp-title">
          <div className="response-head">
            <h2 id="rsvp-title" ref={heading} tabIndex={-1}>
              RSVP
            </h2>
            <p>
              This invitation covers{" "}
              <strong>
                {invitation.seatAllowance}{" "}
                {invitation.seatAllowance === 1 ? "guest" : "guests"}
              </strong>
              .
            </p>
            <p className="deadline">
              By{" "}
              <time dateTime="2026-12-15T23:59:00-05:00">
                December 15 at 11:59 p.m.
              </time>
            </p>
          </div>
          {summary === "closed" || summary === "response" ? (
            <div className="summary" aria-live="polite">
              <strong>
                {summary === "closed" ? "RSVPs closed" : responseStatus.title}
              </strong>
              <p>
                {summary === "closed"
                  ? responseStatus.title
                  : responseStatus.detail}
              </p>
              {responseAttendance && (
                <div className="summary-guests">
                  <strong>{attendanceLabels[responseAttendance]}</strong>
                  {responseAttendance !== "dinner" && (
                    <p>{invitation.ticketPurchase === "guest" ? "Your group will buy its own after-party tickets." : invitation.ticketPurchase === "host" ? "You asked the host to buy after-party tickets for your group." : "Ticket purchase preference not provided."}</p>
                  )}
                  <p>
                    {invitation.attendees.map((guest) => guest.name).join(", ")}
                  </p>
                </div>
              )}
              {summary !== "closed" && (
                <div className="controls">
                  <button type="button" disabled={busy} onClick={beginEdit}>
                    {invitation.status === "declined"
                      ? "Send a new RSVP"
                      : "Edit RSVP"}
                  </button>
                  {invitation.status !== "declined" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setConfirmCancel(true);
                      }}
                    >
                      Cancel RSVP
                    </button>
                  )}
                </div>
              )}
              {confirmCancel && (
                <div
                  className="controls"
                  role="group"
                  aria-label="Confirm cancellation"
                >
                  <p>Cancel for everyone on this invitation?</p>
                  <button type="button" disabled={busy} onClick={decline}>
                    {busy ? "Cancelling…" : "Cancel for everyone"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirmCancel(false);
                      setError("");
                    }}
                  >
                    Keep RSVP
                  </button>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={submit} noValidate aria-busy={busy}>
              <fieldset className="rsvp-fields" disabled={busy}>
                <fieldset>
                  <legend>What will your group attend?</legend>
                  <div className="choices">
                    {(
                      Object.entries(attendanceLabels) as [Attending, string][]
                    ).map(([value, label]) => (
                      <label key={value}>
                        <input
                          type="radio"
                          name="attendance"
                          value={value}
                          checked={attendance === value}
                          onChange={() => {
                            setAttendance(value);
                            setError("");
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                {(attendance === "party" || attendance === "both") && (
                  <fieldset>
                    <legend>Who will buy the after-party tickets?</legend>
                    <p>This choice applies to everyone on this RSVP.</p>
                    <div className="choices">
                      <label><input type="radio" name="ticketPurchase" value="guest" checked={ticketPurchase === "guest"} onChange={() => { setTicketPurchase("guest"); setError(""); }} />We’ll buy our own tickets</label>
                      <label><input type="radio" name="ticketPurchase" value="host" checked={ticketPurchase === "host"} onChange={() => { setTicketPurchase("host"); setError(""); }} />Please buy tickets for us</label>
                    </div>
                  </fieldset>
                )}

                <div className="people">
                  {rows.map((row, index) => (
                    <div className="person" key={row.key}>
                      <label>
                        Guest {index + 1} full name
                        <input
                          value={row.name}
                          maxLength={120}
                          autoComplete="name"
                          placeholder="Full name"
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((item, itemIndex) => {
                                if (itemIndex !== index) return item;
                                const changedSavedName =
                                  event.target.value.trim() !==
                                  item.saved?.name;
                                return {
                                  ...item,
                                  name: event.target.value,
                                  dietary:
                                    changedSavedName && item.dietary === "keep"
                                      ? ""
                                      : item.dietary,
                                };
                              }),
                            )
                          }
                        />
                      </label>
                      {attendance && attendance !== "party" && (
                        <>
                          <label>
                            Food allergies or dietary restrictions
                            <select
                              value={row.dietary}
                              onChange={(event) =>
                                setRows((current) =>
                                  current.map((item, itemIndex) =>
                                    itemIndex === index
                                      ? {
                                          ...item,
                                          dietary: event.target
                                            .value as GuestRow["dietary"],
                                          note: "",
                                        }
                                      : item,
                                  ),
                                )
                              }
                            >
                              <option value="">Choose an answer</option>
                              {row.saved?.hasDietaryAnswer &&
                                row.name.trim() === row.saved.name && (
                                  <option value="keep">
                                    Keep saved answer
                                  </option>
                                )}
                              <option value="none">None</option>
                              <option value="restriction">
                                I have an allergy or dietary restriction
                              </option>
                            </select>
                          </label>
                          {row.dietary === "restriction" && (
                            <label>
                              Dietary details
                              <textarea
                                rows={2}
                                maxLength={2000}
                                value={row.note}
                                onChange={(event) =>
                                  setRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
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
                      {rows.length > 1 && (
                        <button
                          type="button"
                          className="remove-guest"
                          onClick={() =>
                            setRows((current) =>
                              current.filter(
                                (_, itemIndex) => itemIndex !== index,
                              ),
                            )
                          }
                        >
                          Remove this guest
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {rows.length < invitation.seatAllowance && (
                  <div className="controls">
                    <button type="button" onClick={addGuest}>
                      Add a guest
                    </button>
                  </div>
                )}
                <div className="controls form-actions">
                  <button className="primary" type="submit" disabled={busy}>
                    {busy
                      ? "Saving…"
                      : invitation.attendees.length
                        ? "Save RSVP"
                        : "Send RSVP"}
                  </button>
                  {!invitation.attendees.length &&
                    invitation.status === "unanswered" && (
                      <button
                        className="quiet-action"
                        type="button"
                        disabled={busy}
                        onClick={decline}
                      >
                        Decline invitation
                      </button>
                    )}
                  {invitation.status !== "unanswered" && (
                    <button
                      className="quiet-action"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditing(false);
                        setError("");
                        heading.current?.focus();
                      }}
                    >
                      Discard changes
                    </button>
                  )}
                </div>
              </fieldset>
            </form>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </article>
    </main>
  );
}
