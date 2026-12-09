"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  alertMessage,
  badge,
  buttonPrimary,
  buttonQuiet,
  buttonSecondary,
  choiceCard,
  fieldInput,
  fieldLabel,
  headingPlate,
  textLink,
  translucentCard,
  type BadgeTone,
} from "@/app/ui/classes";
import { NativeSelect, NativeSelectOption } from "@/app/ui/native-select";
import { Sparkles } from "@/app/ui/sparkles";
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

const SPARKLE_COLORS = ["#680016", "#DE3730", "#E3D5BB", "#ffc891"];

const attendanceLabels: Record<Attending, string> = {
  dinner: "Dinner only",
  party: "After-party only",
  both: "Dinner and after-party",
};

const attendanceTimes: Record<Attending, string> = {
  dinner: "7:30 PM — 11:00 PM",
  party: "11:00 PM — 3:00 AM",
  both: "7:30 PM — 3:00 AM",
};

const statusCopy: Record<
  GuestInvitation["status"],
  { title: string; detail: string; tone: BadgeTone }
> = {
  unanswered: { title: "No response received", detail: "", tone: "warning" },
  pending: {
    title: "Pending approval",
    detail: "The host will review your RSVP.",
    tone: "warning",
  },
  confirmed: {
    title: "Confirmed",
    detail: "The host has approved your guest list.",
    tone: "success",
  },
  declined: {
    title: "Declined",
    detail: "Your group is down as unable to attend.",
    tone: "error",
  },
  "not-approved": {
    title: "Not approved",
    detail: "You can revise your RSVP before the deadline.",
    tone: "error",
  },
};

function overAllowance(seatAllowance: number) {
  return `This invitation now allows up to ${seatAllowance} ${seatAllowance === 1 ? "guest" : "guests"}. Adjust your guest list to continue.`;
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

// Inline SVG icons (Material Symbols paths, Apache 2.0) so the page loads no icon font.
function DinnerIcon() {
  return (
    <svg viewBox="0 -960 960 960" aria-hidden="true" className="size-8 fill-secondary">
      <path d="M280-80v-366q-51-14-85.5-56T160-600v-280h80v160h40v-160h80v160h40v-160h80v280q0 56-34.5 98T360-446v366h-80Zm400 0v-320H560v-280q0-83 58.5-141.5T760-880v800h-80Z" />
    </svg>
  );
}

function AfterPartyIcon() {
  return (
    <svg viewBox="0 -960 960 960" aria-hidden="true" className="size-8 fill-secondary">
      <path d="M440-120v-320L160-760v-80h640v80L520-440v320h160v80H280v-80h160Zm40-400 145-175H335l145 175Zm0 0Z" />
    </svg>
  );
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
    <>
      <Sparkles
        className="pointer-events-none fixed inset-0 z-0"
        colors={SPARKLE_COLORS}
        density={0.3}
      />
      <main className="relative z-10 mx-auto flex w-full max-w-editorial flex-1 flex-col gap-gutter-md px-page-margin py-gutter-xl md:py-section">
      <header className="flex flex-col gap-gutter-lg">
        <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
          <time dateTime="2026-12-31">Thursday, December 31, 2026</time>
          <span> · Panama City</span>
        </p>
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <h1 className={`${headingPlate} font-display text-display-lg-mobile md:text-display-lg`}>
            New Year&apos;s Eve
          </h1>
          <a className={buttonPrimary} href="#rsvp">
            RSVP
          </a>
        </div>
      </header>

      <section aria-label="Schedule" className="grid gap-gutter-md md:grid-cols-2">
        <article className={`${translucentCard} flex flex-col justify-between gap-gutter-md p-gutter-lg`}>
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <p className="font-mono text-mono-md text-secondary tabular-nums">
                Dec 31 · <time dateTime="2026-12-31T19:30:00-05:00">7:30</time>–
                <time dateTime="2026-12-31T23:00:00-05:00">11:00 p.m.</time>
              </p>
              <DinnerIcon />
            </div>
            <h2 className="font-headline text-headline-sm text-on-surface">Dinner</h2>
            <p className="font-body text-body-md text-on-surface-variant">{invitation.event.venue}</p>
            <a className={textLink} href={invitation.event.directionsUrl} target="_blank" rel="noreferrer">
              Open map
            </a>
            <p className="font-body text-body-md text-on-surface-variant">Dinner will be catered.</p>
          </div>
          <p className="border-t border-outline-variant pt-gutter-md font-mono text-mono-md text-on-surface tabular-nums">
            $35 per person
          </p>
        </article>
        <article className={`${translucentCard} flex flex-col justify-between gap-gutter-md p-gutter-lg`}>
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <p className="font-mono text-mono-md text-secondary tabular-nums">
                <time dateTime="2026-12-31T23:00:00-05:00">
                  Dec 31, 11:00 p.m.
                </time>{" "}
                to{" "}
                <time dateTime="2027-01-01T03:00:00-05:00">Jan 1, 3:00 a.m.</time>
              </p>
              <AfterPartyIcon />
            </div>
            <h2 className="font-headline text-headline-sm text-on-surface">After-party</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {invitation.event.afterParty.name} at {invitation.event.afterParty.venue}
            </p>
            <a className={textLink} href={invitation.event.afterParty.directionsUrl} target="_blank" rel="noreferrer">Open after-party map</a>
            <p className="font-body text-body-md text-on-surface-variant">Tickets are required. Tell us below who will buy them for your group.</p>
            <p className="font-body text-body-md text-on-surface-variant">Head home whenever you&apos;d like.</p>
          </div>
          <p className="border-t border-outline-variant pt-gutter-md font-mono text-mono-md text-on-surface tabular-nums">
            $45 per person + 10% service + 7% tax
          </p>
        </article>
      </section>

      <dl className={`${translucentCard} grid gap-gutter-lg p-gutter-lg md:grid-cols-2`}>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-sm text-on-surface-variant">Dress code</dt>
          <dd className="font-title text-title-md text-on-surface">Formal evening attire</dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-sm text-on-surface-variant">What to bring</dt>
          <dd className="font-body text-body-md text-on-surface">
            Bring whatever you&apos;d like to drink.
            <br />
            We will provide glassware, coolers, etc.
          </dd>
        </div>
      </dl>

      <section id="rsvp" className={`${translucentCard} flex scroll-mt-4 flex-col gap-gutter-lg p-gutter-lg md:p-gutter-xl`} aria-labelledby="rsvp-title">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <h2 id="rsvp-title" ref={heading} tabIndex={-1} className={`${headingPlate} font-headline text-headline-md`}>
              RSVP
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              This invitation covers{" "}
              <strong className="text-on-surface">
                {invitation.seatAllowance}{" "}
                {invitation.seatAllowance === 1 ? "guest" : "guests"}
              </strong>
              .
            </p>
            <p className="font-label text-label-sm text-on-surface-variant">
              By{" "}
              <time dateTime="2026-12-15T23:59:00-05:00">
                December 15 at 11:59 p.m.
              </time>
            </p>
          </div>
        </div>

        {summary === "closed" || summary === "response" ? (
          <div className="surface-enter flex flex-col gap-gutter-md rounded border border-outline-variant bg-surface-container p-gutter-md" aria-live="polite">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <strong className={badge(summary === "closed" ? "neutral" : responseStatus.tone)}>
                {summary === "closed" ? "RSVPs closed" : responseStatus.title}
              </strong>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {summary === "closed"
                ? responseStatus.title
                : responseStatus.detail}
            </p>
            {responseAttendance && (
              <div className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm font-body text-body-md text-on-surface [overflow-wrap:anywhere]">
                <strong className="font-title text-title-md">{attendanceLabels[responseAttendance]}</strong>
                {responseAttendance !== "dinner" && (
                  <p className="text-on-surface-variant">{invitation.ticketPurchase === "guest" ? "Your group will buy its own after-party tickets." : invitation.ticketPurchase === "host" ? "You asked the host to buy after-party tickets for your group." : "Ticket purchase preference not provided."}</p>
                )}
                <p>
                  {invitation.attendees.map((guest) => guest.name).join(", ")}
                </p>
              </div>
            )}
            {summary !== "closed" && (
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button type="button" className={buttonSecondary} disabled={busy} onClick={beginEdit}>
                  {invitation.status === "declined"
                    ? "Send a new RSVP"
                    : "Edit RSVP"}
                </button>
                {invitation.status !== "declined" && (
                  <button
                    type="button"
                    className={buttonSecondary}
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
                className="section-enter flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm"
                role="group"
                aria-label="Confirm cancellation"
              >
                <p className="font-body text-body-md text-on-surface">Cancel for everyone on this invitation?</p>
                <button type="button" className={buttonSecondary} disabled={busy} onClick={decline}>
                  {busy ? "Cancelling…" : "Cancel for everyone"}
                </button>
                <button
                  type="button"
                  className={buttonQuiet}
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
          <form onSubmit={submit} noValidate aria-busy={busy} className="surface-enter flex flex-col gap-gutter-lg">
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-gutter-lg border-0 p-0 disabled:opacity-70">
              <fieldset className="flex min-w-0 flex-col gap-gutter-sm border-0 p-0">
                <legend className="mb-gutter-sm font-label text-label-lg text-on-surface">Which parts of the evening are you attending?</legend>
                <div className="grid gap-gutter-md md:grid-cols-3">
                  {(
                    Object.entries(attendanceLabels) as [Attending, string][]
                  ).map(([value, label]) => (
                    <label key={value} className={`${choiceCard} group`}>
                      <input
                        type="radio"
                        name="attendance"
                        value={value}
                        aria-label={label}
                        className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
                        checked={attendance === value}
                        onChange={() => {
                          setAttendance(value);
                          setError("");
                        }}
                      />
                      <span className="font-title text-title-md text-on-surface">{label}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums group-has-[:checked]:text-secondary">
                        {attendanceTimes[value]}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {(attendance === "party" || attendance === "both") && (
                <fieldset className="section-enter flex min-w-0 flex-col gap-gutter-sm border-0 p-0">
                  <legend className="mb-gutter-xs font-label text-label-lg text-on-surface">Who will buy the after-party tickets?</legend>
                  <p className="mb-gutter-sm font-body text-body-md text-on-surface-variant">This choice applies to everyone on this RSVP.</p>
                  <div className="grid gap-gutter-md md:grid-cols-2">
                    <label className={choiceCard}>
                      <input type="radio" name="ticketPurchase" value="guest" className="absolute inset-0 m-0 size-full cursor-pointer opacity-0" checked={ticketPurchase === "guest"} onChange={() => { setTicketPurchase("guest"); setError(""); }} />
                      We’ll buy our own tickets
                    </label>
                    <label className={choiceCard}>
                      <input type="radio" name="ticketPurchase" value="host" className="absolute inset-0 m-0 size-full cursor-pointer opacity-0" checked={ticketPurchase === "host"} onChange={() => { setTicketPurchase("host"); setError(""); }} />
                      Please buy tickets for us
                    </label>
                  </div>
                </fieldset>
              )}

              <div className="flex flex-col gap-gutter-lg">
                {rows.map((row, index) => (
                  <div className="section-enter grid gap-gutter-md border-t border-outline-variant pt-gutter-lg first:border-t-0 first:pt-0" key={row.key}>
                    <label className={fieldLabel}>
                      Guest {index + 1} full name
                      <input
                        className={fieldInput}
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
                        <label className={`${fieldLabel} section-enter`}>
                          Food allergies or dietary restrictions
                          <NativeSelect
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
                            <NativeSelectOption value="">Choose an answer</NativeSelectOption>
                            {row.saved?.hasDietaryAnswer &&
                              row.name.trim() === row.saved.name && (
                                <NativeSelectOption value="keep">
                                  Keep saved answer
                                </NativeSelectOption>
                              )}
                            <NativeSelectOption value="none">None</NativeSelectOption>
                            <NativeSelectOption value="restriction">
                              I have an allergy or dietary restriction
                            </NativeSelectOption>
                          </NativeSelect>
                        </label>
                        {row.dietary === "restriction" && (
                          <label className={`${fieldLabel} section-enter`}>
                            Dietary details
                            <textarea
                              className={fieldInput}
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
                        className={`${buttonQuiet} justify-self-start`}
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
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button type="button" className={buttonSecondary} onClick={addGuest}>
                    Add a guest
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-gutter-md border-t border-outline-variant pt-gutter-lg">
                <button className={buttonPrimary} type="submit" disabled={busy}>
                  {busy
                    ? "Saving…"
                    : invitation.attendees.length
                      ? "Save RSVP"
                      : "Send RSVP"}
                </button>
                {!invitation.attendees.length &&
                  invitation.status === "unanswered" && (
                    <button
                      className={buttonQuiet}
                      type="button"
                      disabled={busy}
                      onClick={decline}
                    >
                      Decline invitation
                    </button>
                  )}
                {invitation.status !== "unanswered" && (
                  <button
                    className={buttonQuiet}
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
          <p className={`${alertMessage} section-enter`} role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="border-t border-outline-variant pt-gutter-lg font-mono text-mono-sm text-on-surface-variant">
        New Year’s Eve · Dec 31, 2026
      </footer>
    </main>
    </>
  );
}
