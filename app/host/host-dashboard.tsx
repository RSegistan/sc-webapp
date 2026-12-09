"use client";

import { Button } from "@ui-sdk/react/button";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import Link from "next/link";
import {
  Toast,
  ToastClose,
  ToastRegion,
  ToastTitle,
  createToaster,
} from "@ui-sdk/react/toast";
import { useRouter } from "next/navigation";
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buttonPrimary,
  buttonSecondary,
  card,
  fieldInput,
  fieldLabel,
  headingPlate,
} from "@/app/ui/classes";
import type { Attendance, HostInvitation } from "@/lib/rsvp-contract";
import { InvitationsTable } from "./invitations-table";
import { SignOutButton } from "./sign-out-button";

type ListView = "live" | "withdrawn";
type StatusFilter = "all" | HostInvitation["status"];

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All guests" },
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending approval" },
  { value: "unanswered", label: "Unanswered" },
  { value: "declined", label: "Declined" },
  { value: "not-approved", label: "Not approved" },
];

const attending = (attendance: Attendance | null) =>
  attendance === "dinner" || attendance === "both";
const partying = (attendance: Attendance | null) =>
  attendance === "party" || attendance === "both";

function isHostInvitation(value: unknown): value is HostInvitation {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof (value as HostInvitation).id === "string" &&
    typeof (value as HostInvitation).label === "string" &&
    Array.isArray((value as HostInvitation).attendees)
  );
}

function upsertInvitation(list: HostInvitation[], next: HostInvitation) {
  return list.some((item) => item.id === next.id)
    ? list.map((item) => (item.id === next.id ? next : item))
    : [...list, next];
}

function replaceInvitation(list: HostInvitation[], next: HostInvitation) {
  return list.map((item) => (item.id === next.id ? next : item));
}

function removeInvitation(list: HostInvitation[], id: string) {
  return list.filter((item) => item.id !== id);
}

export function HostDashboard({
  initialInvitations,
  origin,
}: {
  initialInvitations: HostInvitation[];
  origin: string;
}) {
  const router = useRouter();
  const [toaster] = useState(() => createToaster());
  const [listView, setListView] = useState<ListView>("live");
  const listViewRef = useRef<ListView>(listView);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [invitations, setInvitations] = useState(initialInvitations);
  const [liveInvitations, setLiveInvitations] = useState(initialInvitations);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listViewRef.current = listView;
  }, [listView]);

  useEffect(
    () => () => {
      toaster.dismiss();
    },
    [toaster],
  );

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

  const notifySuccess = useCallback(
    (text: string) => {
      toaster.success(text);
    },
    [toaster],
  );

  const notifyError = useCallback(
    (text: string) => {
      // Keep announcements in the polite status region so existing status expectations match.
      toaster.error(text, { priority: "polite" });
    },
    [toaster],
  );

  const readInvitations = useCallback(
    async (view?: "withdrawn"): Promise<HostInvitation[]> => {
      // `view=withdrawn` is withdrawn-only, not an additive include with live invitations.
      const path = view === "withdrawn" ? "/host/api?view=withdrawn" : "/host/api";
      const response = await fetch(path, { cache: "no-store" });
      if (response.status === 401) router.replace("/host/sign-in");
      if (!response.ok)
        throw new Error("Could not load the latest guest list. Try again.");
      return response.json();
    },
    [router],
  );

  const refreshLists = useCallback(
    async (view: ListView = listViewRef.current) => {
      if (view === "withdrawn") {
        const [live, withdrawn] = await Promise.all([
          readInvitations(),
          readInvitations("withdrawn"),
        ]);
        setLiveInvitations(live);
        setInvitations(withdrawn);
      } else {
        const live = await readInvitations();
        setLiveInvitations(live);
        setInvitations(live);
      }
    },
    [readInvitations],
  );

  const loadInvitation = useCallback(
    async (id: string): Promise<HostInvitation | null> => {
      try {
        const response = await fetch(
          `/host/api?id=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        if (response.status === 401) {
          router.replace("/host/sign-in");
          return null;
        }
        if (!response.ok) {
          throw new Error("Could not load the current RSVP. Try again.");
        }
        return (await response.json()) as HostInvitation;
      } catch {
        notifyError("Could not load the current RSVP. Try again.");
        return null;
      }
    },
    [notifyError, router],
  );

  const mutate = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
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

        const action = payload.action;
        const updated =
          action === "create"
            ? isHostInvitation(body)
              ? body
              : null
            : body &&
                typeof body === "object" &&
                isHostInvitation((body as { invitation?: unknown }).invitation)
              ? (body as { invitation: HostInvitation }).invitation
              : null;

        if (action === "withdraw" && typeof payload.id === "string") {
          const id = payload.id;
          setLiveInvitations((current) => removeInvitation(current, id));
          if (listViewRef.current === "live") {
            setInvitations((current) => removeInvitation(current, id));
          } else {
            await refreshLists();
          }
        } else if (updated) {
          const currentView = listViewRef.current;
          if (action === "restore") {
            setLiveInvitations((current) => upsertInvitation(current, updated));
            setInvitations((current) =>
              currentView === "withdrawn"
                ? removeInvitation(current, updated.id)
                : upsertInvitation(current, updated),
            );
          } else if (action === "create") {
            setLiveInvitations((current) => upsertInvitation(current, updated));
            if (currentView === "live") {
              setInvitations((current) => upsertInvitation(current, updated));
            }
          } else {
            setLiveInvitations((current) =>
              replaceInvitation(current, updated),
            );
            setInvitations((current) => replaceInvitation(current, updated));
          }
        } else {
          await refreshLists();
        }
        return body;
      } catch (error) {
        notifyError(
          error instanceof Error
            ? error.message
            : "Could not update the invitation.",
        );
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notifyError, refreshLists, router],
  );

  async function switchListView(next: ListView) {
    if (next === listViewRef.current) return;
    setBusy(true);
    try {
      await refreshLists(next);
      listViewRef.current = next;
      setListView(next);
    } catch {
      notifyError("Could not load the latest guest list. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const createInvitation = useCallback(
    async ({ label, seatAllowance }: { label: string; seatAllowance: number }) => {
      const created = await mutate({
        action: "create",
        label,
        seatAllowance,
      });
      if (created) {
        notifySuccess("Invitation created.");
        return true;
      }
      return false;
    },
    [mutate, notifySuccess],
  );

  const copyText = useCallback(
    async (text: string, success: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notifySuccess(success);
      } catch {
        notifyError(
          "Clipboard access is unavailable. Copy the text shown on screen.",
        );
      }
    },
    [notifyError, notifySuccess],
  );

  async function copyCatering() {
    setBusy(true);
    const viewingLive = listViewRef.current === "live";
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
      notifySuccess("Catering summary copied.");
    } catch {
      try {
        await summary;
        notifyError(
          "Clipboard access is unavailable. Copy the latest summary shown on screen.",
        );
      } catch {
        notifyError("Could not load the latest guest list. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  const confirmed = useMemo(
    () => liveInvitations.filter((item) => item.status === "confirmed"),
    [liveInvitations],
  );
  const dinner = useMemo(
    () =>
      confirmed.flatMap((item) =>
        attending(item.attendance) ? item.attendees : [],
      ),
    [confirmed],
  );
  const party = useMemo(
    () =>
      confirmed.flatMap((item) =>
        partying(item.attendance) ? item.attendees : [],
      ),
    [confirmed],
  );
  const both = useMemo(
    () =>
      confirmed.flatMap((item) =>
        item.attendance === "both" ? item.attendees : [],
      ),
    [confirmed],
  );
  const dinnerOnly = useMemo(
    () =>
      confirmed.flatMap((item) =>
        item.attendance === "dinner" ? item.attendees : [],
      ),
    [confirmed],
  );
  const partyOnly = useMemo(
    () =>
      confirmed.flatMap((item) =>
        item.attendance === "party" ? item.attendees : [],
      ),
    [confirmed],
  );
  const catering = useMemo(
    () => cateringSummary(liveInvitations),
    [liveInvitations],
  );
  const withdrawnView = listView === "withdrawn";
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const visibleInvitations = useMemo(() => {
    const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
    return invitations.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      if (item.label.toLowerCase().includes(normalizedQuery)) return true;
      return item.attendees.some(
        (guest) =>
          guest.name.toLowerCase().includes(normalizedQuery) ||
          (guest.note ?? "").toLowerCase().includes(normalizedQuery),
      );
    });
  }, [deferredSearchQuery, invitations, statusFilter]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex w-full max-w-dashboard flex-wrap items-center justify-between gap-gutter-md px-page-margin py-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className={`${headingPlate} font-headline text-headline-md`}>
                Midnight at Casa Sol
              </h1>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-mono text-mono-sm tabular-nums text-secondary">
                DEC 31, 2026
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Host guest ledger &amp; personal invitation links · Panama
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-gutter-sm">
            <Link href="/host/hosts" className={buttonSecondary}>
              Manage hosts
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-dashboard flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl">
        <section
          className="dashboard-summary grid grid-cols-1 gap-gutter-md md:grid-cols-3"
          aria-label="Confirmed attendance counts"
        >
          <div className={`${card} flex h-full flex-col justify-between gap-gutter-sm p-gutter-lg`}>
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-lg text-on-surface-variant">
                Dinner confirmed
              </span>
              <span className="font-mono text-mono-sm tabular-nums text-secondary">
                8:00 PM
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <strong className="font-headline text-headline-lg-mobile tabular-nums text-on-surface md:text-headline-lg">
                {dinner.length}
              </strong>
              <small className="font-label text-label-sm text-secondary">
                Dinner only + both
              </small>
            </div>
          </div>

          <div className={`${card} flex h-full flex-col justify-between gap-gutter-sm p-gutter-lg`}>
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-lg text-on-surface-variant">
                After-party confirmed
              </span>
              <span className="font-mono text-mono-sm tabular-nums text-secondary">
                11:00 PM
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <strong className="font-headline text-headline-lg-mobile tabular-nums text-on-surface md:text-headline-lg">
                {party.length}
              </strong>
              <small className="font-label text-label-sm text-secondary">
                Party only + both
              </small>
            </div>
          </div>

          <div className={`${card} flex h-full flex-col justify-between gap-gutter-sm p-gutter-lg`}>
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-lg text-on-surface-variant">
                Both events
              </span>
              <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
                ALL NIGHT
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <strong className="font-headline text-headline-lg-mobile tabular-nums text-on-surface md:text-headline-lg">
                {both.length}
              </strong>
              <small className="font-label text-label-sm text-on-surface-variant">
                Counted in each total
              </small>
            </div>
          </div>

          <div className={`${card} col-span-full grid gap-gutter-sm p-gutter-lg md:grid-cols-[1fr_auto] md:items-start`}>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface-variant">
                Catering summary
              </span>
              <small className="font-body text-body-md text-on-surface-variant">
                Confirmed dinner guests and named dietary notes
              </small>
            </div>
            <Button
              className={`${buttonSecondary} md:justify-self-end`}
              onClick={copyCatering}
              disabled={busy}
            >
              Copy summary
            </Button>
            <pre className="col-span-full m-0 overflow-auto whitespace-pre-wrap border-t border-outline-variant pt-gutter-sm font-body text-body-md text-on-surface">
              {catering}
            </pre>
          </div>

          <div className="col-span-full grid gap-gutter-md md:grid-cols-3">
            <AttendanceRegion name="Dinner only" people={dinnerOnly} />
            <AttendanceRegion name="After-party only" people={partyOnly} />
            <AttendanceRegion name="Both" people={both} />
          </div>
        </section>

        <CreateInvitationForm busy={busy} onCreate={createInvitation} />

        <section className="flex flex-col gap-gutter-md" aria-label="Invitations">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <h2 className="flex items-baseline gap-gutter-sm font-headline text-headline-md text-on-surface">
              {withdrawnView ? "Withdrawn invitations" : "Invitations"}{" "}
              <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">
                {visibleInvitations.length}
              </span>
            </h2>
            <SegmentedControl
              aria-label="Invitation list"
              className="relative inline-grid grid-cols-2 rounded border border-outline-variant bg-surface-container-lowest p-1"
              value={listView}
              onValueChange={(value) => {
                if (value === "live" || value === "withdrawn")
                  void switchListView(value);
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

          <div className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-center">
            <div
              className="flex flex-wrap items-center gap-gutter-xs"
              role="group"
              aria-label="Filter guests by RSVP status"
            >
              {statusFilters.map((filter) => {
                const active = statusFilter === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(filter.value)}
                    className={
                      active
                        ? "min-h-9 cursor-pointer rounded border border-primary bg-primary px-3 py-1.5 font-label text-label-sm text-on-primary transition-colors duration-state-change ease-state-change"
                        : "min-h-9 cursor-pointer rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-label text-label-sm text-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-surface-container"
                    }
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <label className="relative flex w-full items-center md:w-72">
              <span className="sr-only">Search guest list</span>
              <svg
                className="pointer-events-none absolute left-3 h-4 w-4 text-on-surface-variant"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search guest or dietary note"
                className="min-h-11 w-full rounded border border-outline bg-surface-container-lowest py-2 pl-9 pr-gutter-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant transition-colors duration-state-change ease-state-change focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>
          </div>

          {visibleInvitations.length === 0 ? (
            <p className="py-gutter-xl font-body text-body-md text-on-surface-variant">
              {invitations.length === 0
                ? withdrawnView
                  ? "No withdrawn invitations yet."
                  : "Your invitations will appear here."
                : "No invitations match the current filter."}
            </p>
          ) : (
            <InvitationsTable
              invitations={visibleInvitations}
              listView={listView}
              origin={origin}
              busy={busy}
              mutate={mutate}
              copyText={copyText}
              loadInvitation={loadInvitation}
            />
          )}
        </section>
      </main>

      <ToastRegion toaster={toaster} side="bottom" align="end" aria-label="Notifications">
        {() => (
          <Toast className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm font-body text-body-md">
            <ToastTitle className="font-label text-label-lg" />
            <ToastClose
              aria-label="Dismiss notification"
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-current opacity-80 transition-opacity duration-state-change hover:opacity-100"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
              </svg>
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </div>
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

const CreateInvitationForm = memo(function CreateInvitationForm({
  busy,
  onCreate,
}: {
  busy: boolean;
  onCreate: (input: { label: string; seatAllowance: number }) => Promise<boolean>;
}) {
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState("2");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const created = await onCreate({
      label,
      seatAllowance: Number(seats),
    });
    if (created) {
      setLabel("");
    }
  }

  return (
    <section className={`${card} flex flex-col gap-gutter-lg p-gutter-lg`}>
      <h2 className={`${headingPlate} font-headline text-headline-sm`}>
        Create a private link
      </h2>
      <form
        onSubmit={handleSubmit}
        className="grid gap-gutter-md md:grid-cols-[minmax(0,1fr)_8rem_auto] md:items-end"
      >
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
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <path d="M8 3v10M3 8h10" strokeLinecap="round" />
          </svg>
          Create invitation
        </Button>
      </form>
    </section>
  );
});

const AttendanceRegion = memo(function AttendanceRegion({
  name,
  people,
}: {
  name: string;
  people: HostInvitation["attendees"];
}) {
  return (
    <section aria-label={name} className={`${card} min-w-0 p-gutter-lg`}>
      <h2 className="font-headline text-headline-sm text-on-surface">{name}</h2>
      {people.length ? (
        <ul className="mt-gutter-sm list-disc pl-gutter-lg font-body text-body-md text-on-surface">
          {people.map((person) => (
            <li key={person.id}>{person.name}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">
          No confirmed guests
        </p>
      )}
    </section>
  );
});
