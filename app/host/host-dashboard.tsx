"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  badge,
  buttonPrimary,
  buttonQuiet,
  buttonSecondary,
  card,
  fieldInput,
  fieldLabel,
  headingPlate,
  type BadgeTone,
} from "@/app/ui/classes";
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
const statusTones: Record<HostInvitation["status"], BadgeTone> = {
  unanswered: "neutral",
  pending: "warning",
  confirmed: "success",
  declined: "error",
  "not-approved": "error",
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

  async function readInvitations(view?: "withdrawn"): Promise<HostInvitation[]> {
    // `view=withdrawn` is withdrawn-only, not an additive include with live invitations.
    const path = view === "withdrawn" ? "/host/api?view=withdrawn" : "/host/api";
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
    <main className="mx-auto flex min-h-screen w-full max-w-dashboard flex-col gap-gutter-xl px-page-margin py-gutter-xl md:py-section">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-outline-variant pb-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-mono text-mono-sm text-on-surface-variant">December 31, 2026 · Panama</p>
          <h1 className={`${headingPlate} font-display text-headline-lg-mobile md:text-headline-lg`}>Host dashboard</h1>
        </div>
        <div className="flex flex-wrap items-start gap-gutter-sm">
          <Link href="/host/hosts" className={buttonSecondary}>
            Manage hosts
          </Link>
          <SignOutButton />
        </div>
      </header>

      <section
        className="dashboard-summary grid grid-cols-3 gap-gutter-md"
        aria-label="Confirmed attendance counts"
      >
        <div className={`${card} flex flex-col gap-gutter-xs p-gutter-md`}>
          <span className="font-label text-label-sm text-on-surface-variant">Dinner</span>
          <strong className="font-display text-headline-lg tabular-nums text-on-surface">{dinner.length}</strong>
          <small className="font-label text-label-sm text-on-surface-variant">Dinner only + both</small>
        </div>
        <div className={`${card} flex flex-col gap-gutter-xs p-gutter-md`}>
          <span className="font-label text-label-sm text-on-surface-variant">After-party</span>
          <strong className="font-display text-headline-lg tabular-nums text-on-surface">{party.length}</strong>
          <small className="font-label text-label-sm text-on-surface-variant">Party only + both</small>
        </div>
        <div className={`${card} flex flex-col gap-gutter-xs p-gutter-md`}>
          <span className="font-label text-label-sm text-on-surface-variant">Both</span>
          <strong className="font-display text-headline-lg tabular-nums text-on-surface">{both.length}</strong>
          <small className="font-label text-label-sm text-on-surface-variant">Counted in each total</small>
        </div>
        <div className={`${card} col-span-full grid gap-gutter-sm p-gutter-md md:grid-cols-[1fr_auto] md:items-start`}>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Catering summary</span>
            <small className="font-body text-body-md text-on-surface-variant">Confirmed dinner guests and named dietary notes</small>
          </div>
          <Button className={`${buttonSecondary} md:justify-self-end`} onClick={copyCatering} disabled={busy}>
            Copy summary
          </Button>
          <pre className="col-span-full m-0 whitespace-pre-wrap overflow-auto border-t border-outline-variant pt-gutter-sm font-body text-body-md text-on-surface">{catering}</pre>
        </div>
        <div className="col-span-full grid gap-gutter-md md:grid-cols-3">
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

      <section className={`${card} flex flex-col gap-gutter-lg p-gutter-lg`}>
        <h2 className="font-headline text-headline-md text-on-surface">Create a private link</h2>
        <form onSubmit={create} className="grid gap-gutter-md md:grid-cols-[minmax(0,1fr)_8rem_auto] md:items-end">
          <label className={fieldLabel}>
            Invitation label
            <input
              className={fieldInput}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              required
              maxLength={120}
              placeholder="The Rivera family"
            />
          </label>
          <label className={fieldLabel}>
            Seats
            <input
              className={fieldInput}
              type="number"
              min="1"
              step="1"
              value={seats}
              onChange={(event) => setSeats(event.target.value)}
              required
            />
          </label>
          <Button type="submit" className={buttonPrimary} disabled={busy}>
            Create invitation
          </Button>
        </form>
      </section>

      {message && (
        <p
          className="sticky top-gutter-sm z-10 w-max max-w-full rounded border border-outline bg-surface-container px-gutter-md py-gutter-sm font-body text-body-md text-on-surface"
          role="status"
        >
          {message}
        </p>
      )}

      <section className="flex flex-col gap-gutter-md" aria-label="Invitations">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <h2 className="flex items-baseline gap-gutter-sm font-headline text-headline-md text-on-surface">
            {withdrawnView ? "Withdrawn invitations" : "Invitations"}{" "}
            <span className="font-mono text-mono-md text-on-surface-variant">{invitations.length}</span>
          </h2>
          <SegmentedControl
            aria-label="Invitation list"
            className="relative inline-grid grid-cols-2 rounded border border-outline-variant bg-surface-container-lowest p-1"
            value={listView}
            onValueChange={(value) => {
              if (value === "live" || value === "withdrawn") void switchListView(value);
            }}
          >
            <SegmentedControlIndicator className="rounded-sm bg-surface-container-high transition-transform duration-state-change ease-state-change" />
            <SegmentedControlItem
              value="live"
              disabled={busy}
              className="relative z-10 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-sm px-gutter-md font-label text-label-lg text-on-surface-variant transition-colors duration-state-change ease-state-change data-[state=checked]:text-on-surface disabled:cursor-default disabled:opacity-50"
            >
              Live
            </SegmentedControlItem>
            <SegmentedControlItem
              value="withdrawn"
              disabled={busy}
              className="relative z-10 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-sm px-gutter-md font-label text-label-lg text-on-surface-variant transition-colors duration-state-change ease-state-change data-[state=checked]:text-on-surface disabled:cursor-default disabled:opacity-50"
            >
              Withdrawn
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
        {invitations.length === 0 ? (
          <p className="py-gutter-xl font-body text-body-md text-on-surface-variant">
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
    <section aria-label={name} className={`${card} min-w-0 p-gutter-md`}>
      <h2 className="font-headline text-headline-sm text-on-surface">{name}</h2>
      {people.length ? (
        <ul className="mt-gutter-sm list-disc pl-gutter-lg font-body text-body-md text-on-surface">
          {people.map((person) => (
            <li key={person.id}>{person.name}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">No confirmed guests</p>
      )}
    </section>
  );
}

function InvitationCard({
  invitation,
  origin,
  busy,
  mutate,
  copyText,
  loadInvitation,
}: {
  invitation: HostInvitation;
  busy: boolean;
  origin: string;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  copyText: (text: string, success: string) => Promise<void>;
  loadInvitation: (id: string) => Promise<HostInvitation | null>;
}) {
  const withdrawn = invitation.withdrawnAt !== null;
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
    <article className={`invitation-card ${card} flex flex-col gap-gutter-md p-gutter-lg`}>
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-headline-sm text-on-surface">{invitation.label}</h3>
          <p className="flex flex-wrap items-center gap-gutter-sm font-body text-body-md text-on-surface-variant">
            {invitation.seatAllowance} seat
            {invitation.seatAllowance === 1 ? "" : "s"} ·{" "}
            <span className={badge(statusTones[invitation.status])}>
              {statusNames[invitation.status]}
            </span>
            {withdrawn ? " · Withdrawn" : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          {!withdrawn && (
            <>
              <Button
                className={buttonSecondary}
                onClick={() => copyText(link, "Invitation link copied.")}
                disabled={busy}
              >
                Copy link
              </Button>
              <Button className={buttonSecondary} onClick={rotate} disabled={busy}>
                Replace link
              </Button>
              <Button
                className={buttonSecondary}
                onClick={() => mutate({ action: "withdraw", id: invitation.id })}
                disabled={busy}
              >
                Withdraw
              </Button>
            </>
          )}
          {withdrawn && (
            <Button
              className={buttonSecondary}
              onClick={() => mutate({ action: "restore", id: invitation.id })}
              disabled={busy}
            >
              Restore
            </Button>
          )}
        </div>
      </header>
      {!withdrawn && (
        <p className="invitation-url break-all font-mono text-mono-sm text-on-surface-variant">{link}</p>
      )}
      {!withdrawn && (
        <Button
          ref={allowanceTrigger}
          className={`${buttonSecondary} self-start`}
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
          className="flex max-w-96 flex-col gap-gutter-md"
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
          <Field className={fieldLabel}>
            <FieldLabel>Seat allowance</FieldLabel>
            <Input
              className={fieldInput}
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
          <div className="flex flex-wrap gap-gutter-sm">
            <Button type="submit" className={buttonPrimary} disabled={busy}>Save</Button>
            <Button
              className={buttonSecondary}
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
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md font-body text-body-md text-on-surface">
          <p>
            <strong className="font-title text-title-md">Attendance:</strong>{" "}
            {attendanceNames[invitation.attendance]}
          </p>
          {partying(invitation.attendance) && <p><strong className="font-title text-title-md">After-party tickets:</strong>{" "}{invitation.ticketPurchase === "host" ? `Host to buy for ${invitation.attendees.length} guests` : invitation.ticketPurchase === "guest" ? "Guests buying their own" : "Not answered"}</p>}
          <ul className="list-disc pl-gutter-lg">
            {invitation.attendees.map((person) => (
              <li key={person.id}>
                <strong className="font-title text-title-md">{person.name}</strong>
                {person.dietary === "restriction" ? (
                  <span className="text-on-surface-variant"> · {person.note}</span>
                ) : person.dietary === "none" ? (
                  <span className="text-on-surface-variant"> · No dietary restrictions</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!withdrawn && invitation.status === "pending" && (
        <div className="flex flex-wrap gap-gutter-sm">
          <Button className={buttonPrimary} onClick={() => review("approve")} disabled={busy}>
            Approve reviewed list
          </Button>
          <Button className={buttonSecondary} onClick={() => review("reject")} disabled={busy}>
            Mark not approved
          </Button>
        </div>
      )}
      {!withdrawn && (
        <details className="border-t border-outline-variant pt-gutter-md" open={editOpen}>
        <summary
          className="cursor-pointer font-label text-label-lg text-on-surface-variant hover:text-on-surface"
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
        <div className="mt-gutter-md grid gap-gutter-md">
          <label className={fieldLabel}>
            Attendance
            <select
              className={fieldInput}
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
            <label className={fieldLabel}>
              After-party tickets
              <select className={fieldInput} value={ticketPurchase} onChange={(event) => setTicketPurchase(event.target.value as TicketPurchase | "")}>
                <option value="">Choose who will buy tickets</option>
                <option value="guest">Guests buying their own</option>
                <option value="host">Host to buy for the group</option>
              </select>
            </label>
          )}
          {attendance !== "decline" && (
            <div className="grid gap-gutter-md">
              {guests.map((guest, index) => (
                <fieldset key={guest.key} className="grid min-w-0 gap-gutter-md rounded border border-outline-variant p-gutter-md md:grid-cols-2">
                  <legend className="px-gutter-xs font-label text-label-sm text-on-surface-variant">Guest {index + 1}</legend>
                  <label className={fieldLabel}>
                    Full name
                    <input
                      className={fieldInput}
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
                      <label className={fieldLabel}>
                        Dietary answer
                        <select
                          className={fieldInput}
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
                        <label className={`${fieldLabel} md:col-span-2`}>
                          Dietary note
                          <textarea
                            className={fieldInput}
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
                      className={`${buttonQuiet} justify-self-start`}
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
                <Button className={`${buttonSecondary} justify-self-start`} onClick={addGuest}>Add guest</Button>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-gutter-sm">
            <Button className={buttonPrimary} onClick={save} disabled={busy}>
              Save host changes
            </Button>
            {snapshot.status !== "declined" && snapshot.attendance !== null && (
              <Button
                className={buttonSecondary}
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
