"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import {
  columnVisibilityFeature,
  createColumnHelper,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import {
  createContext,
  memo,
  Suspense,
  use,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  badge,
  buttonPrimary,
  buttonQuiet,
  buttonSecondary,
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

type GuestDraft = {
  id?: string;
  key: string;
  name: string;
  dietary: "none" | "restriction";
  note: string;
};

type ActiveSheet = {
  id: string;
  label: string;
  promise: Promise<HostInvitation | null>;
};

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

const columnLabels: Record<string, string> = {
  label: "Invitation",
  attendance: "Attendance",
  status: "Status",
  dietary: "Dietary / Notes",
  link: "Personal Invite Link",
};

const columnWidths: Record<string, string> = {
  label: "minmax(180px, 1.4fr)",
  attendance: "minmax(150px, 1.05fr)",
  status: "minmax(130px, 0.85fr)",
  dietary: "minmax(160px, 1.1fr)",
  link: "minmax(200px, 1.3fr)",
  actions: "minmax(180px, auto)",
};

const iconButton =
  "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-outline bg-surface text-on-surface transition-colors duration-state-change ease-state-change hover:border-on-surface-variant hover:bg-surface-container disabled:cursor-default disabled:opacity-50";

const iconButtonPrimary =
  "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-primary bg-primary text-on-primary transition-colors duration-state-change ease-state-change hover:bg-primary-container disabled:cursor-default disabled:opacity-50";

const partying = (attendance: Attendance | null) =>
  attendance === "party" || attendance === "both";

const features = tableFeatures({
  rowSortingFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
});
const columnHelper = createColumnHelper<typeof features, HostInvitation>();

const BusyContext = createContext(false);

export const InvitationsTable = memo(function InvitationsTable({
  invitations,
  listView,
  origin,
  busy,
  mutate,
  copyText,
  loadInvitation,
}: {
  invitations: HostInvitation[];
  listView: "live" | "withdrawn";
  origin: string;
  busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  copyText: (text: string, success: string) => Promise<void>;
  loadInvitation: (id: string) => Promise<HostInvitation | null>;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({
    link: false,
  });
  const [activeSheet, setActiveSheet] = useState<ActiveSheet | null>(null);
  const busyRef = useRef(busy);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const openRsvpSheet = useCallback(
    (invitation: HostInvitation) => {
      if (invitation.withdrawnAt !== null || busyRef.current) return;
      setActiveSheet({
        id: invitation.id,
        label: invitation.label,
        promise: loadInvitation(invitation.id),
      });
    },
    [loadInvitation],
  );

  const closeRsvpSheet = useCallback(() => {
    setActiveSheet(null);
  }, []);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          header: "Invitation",
          cell: (info) => {
            const invitation = info.row.original;
            return (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-on-surface">
                  {invitation.label}
                </span>
                <span className="font-label text-label-sm tabular-nums text-on-surface-variant">
                  {invitation.seatAllowance} seat
                  {invitation.seatAllowance === 1 ? "" : "s"}
                </span>
                {invitation.attendees.length > 0 && (
                  <span className="font-body text-body-md text-on-surface-variant">
                    {invitation.attendees.map((person) => person.name).join(", ")}
                  </span>
                )}
              </div>
            );
          },
        }),
        columnHelper.accessor((row) => row.attendance ?? "", {
          id: "attendance",
          header: "Attendance",
          cell: (info) => {
            const invitation = info.row.original;
            if (!invitation.attendance) {
              return (
                <span className="font-body text-body-md text-on-surface-variant">
                  —
                </span>
              );
            }
            return (
              <div className="flex flex-col gap-gutter-xs">
                <span
                  className={`font-body text-body-md ${
                    invitation.attendance === "party"
                      ? "text-secondary"
                      : "text-on-surface-variant"
                  }`}
                >
                  {attendanceNames[invitation.attendance]}
                </span>
                {partying(invitation.attendance) && (
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {invitation.ticketPurchase === "host"
                      ? `Host to buy for ${invitation.attendees.length} guests`
                      : invitation.ticketPurchase === "guest"
                        ? "Guests buying their own"
                        : "Not answered"}
                  </span>
                )}
              </div>
            );
          },
        }),
        columnHelper.accessor("status", {
          header: "Status",
          cell: (info) => {
            const invitation = info.row.original;
            const withdrawn = invitation.withdrawnAt !== null;
            return (
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <span className={badge(statusTones[invitation.status])}>
                  {statusNames[invitation.status]}
                </span>
                {withdrawn && (
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Withdrawn
                  </span>
                )}
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "dietary",
          header: "Dietary / Notes",
          cell: (info) => {
            const invitation = info.row.original;
            if (
              !invitation.attendance ||
              invitation.attendance === "decline" ||
              invitation.attendees.length === 0
            ) {
              return (
                <span className="font-body text-body-md text-on-surface-variant">
                  —
                </span>
              );
            }
            const restrictions = invitation.attendees.filter(
              (person) => person.dietary === "restriction" && person.note,
            );
            if (restrictions.length > 0) {
              return (
                <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface">
                  {restrictions.map((person) => (
                    <li key={person.id}>
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {person.name}:
                      </span>{" "}
                      {person.note}
                    </li>
                  ))}
                </ul>
              );
            }
            const hasDietaryAnswer = invitation.attendees.some(
              (person) => person.dietary === "none",
            );
            return (
              <span className="font-body text-body-md text-on-surface-variant">
                {hasDietaryAnswer ? "No dietary restrictions" : "—"}
              </span>
            );
          },
        }),
        columnHelper.display({
          id: "link",
          header: "Personal Invite Link",
          cell: (info) => {
            const invitation = info.row.original;
            if (invitation.withdrawnAt !== null) {
              return (
                <span className="font-body text-body-md text-on-surface-variant">
                  —
                </span>
              );
            }
            return (
              <p className="invitation-url break-all font-mono text-mono-sm text-on-surface-variant">
                {`${origin}/i/${invitation.token}`}
              </p>
            );
          },
        }),
        columnHelper.display({
          id: "actions",
          enableHiding: false,
          header: () => <span className="block text-right">Actions</span>,
          cell: (info) => (
            <InvitationActionsCell
              invitation={info.row.original}
              origin={origin}
              mutate={mutate}
              copyText={copyText}
            />
          ),
        }),
      ]),
    [copyText, mutate, origin],
  );

  const table = useTable<typeof features, HostInvitation>({
    features,
    data: invitations,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
  });

  const visibleColumns = table.getVisibleLeafColumns();
  const gridTemplateColumns = visibleColumns
    .map((column) => columnWidths[column.id] ?? "minmax(140px, 1fr)")
    .join(" ");

  return (
    <BusyContext.Provider value={busy}>
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-end">
          <Popover>
            <PopoverTrigger className={`${buttonSecondary} min-h-9 px-3 py-1.5 text-label-sm`}>
              <ColumnsIcon />
              Columns
            </PopoverTrigger>
            <PopoverContent className="z-30 w-56 rounded border border-outline bg-surface-container p-gutter-md text-on-surface">
              <PopoverTitle className="font-label text-label-sm text-on-surface-variant">
                Toggle columns
              </PopoverTitle>
              <div className="mt-gutter-sm flex flex-col gap-gutter-xs">
                {table
                  .getAllLeafColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <label
                      key={column.id}
                      className="flex cursor-pointer items-center gap-gutter-sm rounded-sm px-gutter-xs py-1 font-body text-body-md text-on-surface hover:bg-surface-container-high"
                    >
                      <input
                        type="checkbox"
                        checked={column.getIsVisible()}
                        onChange={column.getToggleVisibilityHandler()}
                        className="h-4 w-4 rounded-sm border-outline bg-surface-container-lowest text-primary focus:ring-primary"
                      />
                      <span>{columnLabels[column.id] ?? column.id}</span>
                    </label>
                  ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="w-full overflow-x-auto">
          <div
            role="table"
            aria-label="Guest list and individual invitation links"
            className="w-full min-w-[780px] overflow-hidden rounded border border-outline-variant bg-surface-container-lowest"
          >
            <div
              role="rowgroup"
              className="border-b border-outline-variant bg-surface-container-low"
            >
              {table.getHeaderGroups().map((headerGroup) => (
                <div
                  key={headerGroup.id}
                  role="row"
                  className="grid"
                  style={{ gridTemplateColumns }}
                >
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    return (
                      <div
                        key={header.id}
                        role="columnheader"
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : canSort
                                ? "none"
                                : undefined
                        }
                        className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex cursor-pointer items-center gap-gutter-xs text-left font-label text-label-sm text-on-surface-variant transition-colors duration-state-change hover:text-on-surface"
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                            {sorted === "asc"
                              ? " ↑"
                              : sorted === "desc"
                                ? " ↓"
                                : ""}
                          </button>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div role="rowgroup" className="divide-y divide-outline-variant">
              {table.getRowModel().rows.map((row) => (
                <InvitationRow
                  key={`${row.original.id}-${row.original.editRevision}-${listView}`}
                  row={row}
                  gridTemplateColumns={gridTemplateColumns}
                  busy={busy}
                  mutate={mutate}
                  loadInvitation={loadInvitation}
                  onOpenRsvp={openRsvpSheet}
                />
              ))}
            </div>
          </div>
        </div>

        <RsvpEditorSheet
          activeSheet={activeSheet}
          busy={busy}
          mutate={mutate}
          onClose={closeRsvpSheet}
        />
      </div>
    </BusyContext.Provider>
  );
});

function InvitationActionsCell({
  invitation,
  origin,
  mutate,
  copyText,
}: {
  invitation: HostInvitation;
  origin: string;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  copyText: (text: string, success: string) => Promise<void>;
}) {
  const busy = useContext(BusyContext);
  const withdrawn = invitation.withdrawnAt !== null;
  const link = `${origin}/i/${invitation.token}`;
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
  const review = (decision: "approve" | "reject") =>
    mutate({
      action: "review",
      id: invitation.id,
      decision,
      listVersion: invitation.listVersion,
    });

  return (
    <div
      className="flex flex-wrap justify-end gap-gutter-xs"
      onClick={(event) => event.stopPropagation()}
    >
      {!withdrawn ? (
        <>
          {invitation.status === "pending" && (
            <>
              <Button
                className={iconButtonPrimary}
                aria-label="Approve reviewed list"
                title="Approve reviewed list"
                onClick={() => review("approve")}
                disabled={busy}
              >
                <CheckIcon />
              </Button>
              <Button
                className={iconButton}
                aria-label="Mark not approved"
                title="Mark not approved"
                onClick={() => review("reject")}
                disabled={busy}
              >
                <XCircleIcon />
              </Button>
            </>
          )}
          <Button
            className={iconButton}
            aria-label="Copy link"
            title="Copy link"
            onClick={() => copyText(link, "Invitation link copied.")}
            disabled={busy}
          >
            <CopyIcon />
          </Button>
          <Button
            className={iconButton}
            aria-label="Replace link"
            title="Replace link"
            onClick={rotate}
            disabled={busy}
          >
            <RefreshIcon />
          </Button>
          <Button
            className={iconButton}
            aria-label="Withdraw"
            title="Withdraw"
            onClick={() =>
              mutate({ action: "withdraw", id: invitation.id })
            }
            disabled={busy}
          >
            <ArchiveIcon />
          </Button>
        </>
      ) : (
        <Button
          className={iconButton}
          aria-label="Restore"
          title="Restore"
          onClick={() =>
            mutate({ action: "restore", id: invitation.id })
          }
          disabled={busy}
        >
          <RestoreIcon />
        </Button>
      )}
    </div>
  );
}

const RsvpEditorSheet = memo(function RsvpEditorSheet({
  activeSheet,
  busy,
  mutate,
  onClose,
}: {
  activeSheet: ActiveSheet | null;
  busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
}) {
  return (
    <Drawer
      side="right"
      preventEdgeSwipe
      open={activeSheet !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerBackdrop className="bg-black/60" />
      <DrawerContent className="flex h-full w-full max-w-lg flex-col border-l border-outline-variant bg-surface-container-lowest text-on-surface">
        <header className="flex items-start justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-low px-gutter-lg py-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <DrawerTitle className={`${headingPlate} font-headline text-headline-sm`}>
              {activeSheet ? activeSheet.label : "Edit RSVP"}
            </DrawerTitle>
            <DrawerDescription className="font-body text-body-md text-on-surface-variant">
              Update attendance, guest details, or cancel this RSVP.
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close RSVP editor"
            className={iconButton}
          >
            <CloseIcon />
          </DrawerClose>
        </header>

        <div className="flex-1 overflow-y-auto p-gutter-lg">
          {activeSheet && (
            <Suspense fallback={<RsvpSheetSkeleton />}>
              <RsvpSheetBody
                key={activeSheet.id}
                promise={activeSheet.promise}
                busy={busy}
                mutate={mutate}
                onClose={onClose}
              />
            </Suspense>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
});

const InvitationRow = memo(function InvitationRow({
  row,
  gridTemplateColumns,
  busy,
  mutate,
  loadInvitation,
  onOpenRsvp,
}: {
  row: Row<typeof features, HostInvitation>;
  gridTemplateColumns: string;
  busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  loadInvitation: (id: string) => Promise<HostInvitation | null>;
  onOpenRsvp: (invitation: HostInvitation) => void;
}) {
  const invitation = row.original;
  const withdrawn = invitation.withdrawnAt !== null;
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [allowanceDraft, setAllowanceDraft] = useState<{
    value: string;
    editRevision: number;
  } | null>(null);
  const allowanceTrigger = useRef<HTMLButtonElement>(null);

  const allowanceEditor =
    allowanceDraft && allowanceDraft.editRevision === invitation.editRevision
      ? allowanceDraft
      : null;

  return (
    <article
      role="row"
      onClick={!withdrawn ? () => onOpenRsvp(invitation) : undefined}
      className={`invitation-card transition-colors duration-state-change hover:bg-surface-container-low ${
        !withdrawn ? "cursor-pointer" : ""
      }`}
    >
      <div
        className="grid items-start"
        style={{ gridTemplateColumns }}
      >
        {row.getVisibleCells().map((cell) => (
          <div key={cell.id} role="cell" className="min-w-0 px-gutter-md py-3.5">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </div>
        ))}
      </div>

      {!withdrawn && (
        <div
          className="flex flex-col gap-gutter-sm border-t border-outline-variant/60 bg-surface-container-lowest/60 px-gutter-md py-gutter-xs"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-variant">
              Click row to edit RSVP
            </span>
            <Button
              ref={allowanceTrigger}
              className={iconButton}
              aria-label="Edit seat allowance"
              title="Edit seat allowance"
              disabled={busy || loadingDraft || allowanceEditor !== null}
              onClick={async () => {
                setLoadingDraft(true);
                const latest = await loadInvitation(invitation.id);
                setLoadingDraft(false);
                if (latest)
                  setAllowanceDraft({
                    value: String(latest.seatAllowance),
                    editRevision: latest.editRevision,
                  });
              }}
            >
              <SeatsIcon />
            </Button>
          </div>

          {allowanceEditor && (
            <form
              className="mb-gutter-xs flex max-w-96 flex-col gap-gutter-md rounded border border-outline-variant bg-surface-container-low p-gutter-md"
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
                  onValueChange={(value) =>
                    setAllowanceDraft({ ...allowanceEditor, value })
                  }
                />
              </Field>
              <div className="flex flex-wrap gap-gutter-sm">
                <Button type="submit" className={buttonPrimary} disabled={busy}>
                  Save
                </Button>
                <Button
                  className={buttonSecondary}
                  disabled={busy}
                  onClick={() => {
                    setAllowanceDraft(null);
                    requestAnimationFrame(() =>
                      allowanceTrigger.current?.focus(),
                    );
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </article>
  );
});

function RsvpSheetBody({
  promise,
  busy,
  mutate,
  onClose,
}: {
  promise: Promise<HostInvitation | null>;
  busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
}) {
  const invitation = use(promise);

  if (!invitation) {
    return (
      <p className="font-body text-body-md text-on-surface-variant">
        Could not load this invitation. Close the panel and try again.
      </p>
    );
  }

  return (
    <RsvpSheetForm
      key={`${invitation.id}-${invitation.editRevision}`}
      invitation={invitation}
      busy={busy}
      mutate={mutate}
      onClose={onClose}
    />
  );
}

function RsvpSheetForm({
  invitation,
  busy,
  mutate,
  onClose,
}: {
  invitation: HostInvitation;
  busy: boolean;
  mutate: (payload: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
}) {
  const [guests, setGuests] = useState<GuestDraft[]>(() =>
    draftGuests(invitation),
  );
  const [attendance, setAttendance] = useState<Attendance>(
    invitation.attendance ?? "dinner",
  );
  const [ticketPurchase, setTicketPurchase] = useState<TicketPurchase | "">(
    invitation.ticketPurchase ?? "",
  );
  const nextDraft = useRef(1);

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

  async function save() {
    const result = await mutate({
      action: "save",
      id: invitation.id,
      editRevision: invitation.editRevision,
      input: payloadFor(attendance, guests),
    });
    if (result) onClose();
  }

  async function cancelRsvp() {
    const result = await mutate({
      action: "save",
      id: invitation.id,
      editRevision: invitation.editRevision,
      input: { attendance: "decline", attendees: [] },
    });
    if (result) onClose();
  }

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
    <div className="grid gap-gutter-md">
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
          <select
            className={fieldInput}
            value={ticketPurchase}
            onChange={(event) =>
              setTicketPurchase(event.target.value as TicketPurchase | "")
            }
          >
            <option value="">Choose who will buy tickets</option>
            <option value="guest">Guests buying their own</option>
            <option value="host">Host to buy for the group</option>
          </select>
        </label>
      )}

      {attendance !== "decline" && (
        <div className="grid gap-gutter-md">
          {guests.map((guest, index) => (
            <fieldset
              key={guest.key}
              className="grid min-w-0 gap-gutter-md rounded border border-outline-variant p-gutter-md"
            >
              <legend className="px-gutter-xs font-label text-label-sm text-on-surface-variant">
                Guest {index + 1}
              </legend>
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
                    <label className={fieldLabel}>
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
            <Button
              className={`${buttonSecondary} justify-self-start`}
              onClick={addGuest}
            >
              Add guest
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <Button className={buttonPrimary} onClick={save} disabled={busy}>
          Save host changes
        </Button>
        {invitation.status !== "declined" && invitation.attendance !== null && (
          <Button
            className={buttonSecondary}
            disabled={busy}
            onClick={cancelRsvp}
          >
            Cancel RSVP
          </Button>
        )}
      </div>
    </div>
  );
}

function RsvpSheetSkeleton() {
  return (
    <div
      className="flex flex-col gap-gutter-lg"
      role="status"
      aria-label="Loading RSVP details"
    >
      <div className="flex flex-col gap-gutter-xs">
        <div className="h-4 w-24 animate-pulse rounded-sm bg-surface-container-high" />
        <div className="h-11 w-full animate-pulse rounded bg-surface-container" />
      </div>
      <div className="flex flex-col gap-gutter-md rounded border border-outline-variant p-gutter-md">
        <div className="h-4 w-20 animate-pulse rounded-sm bg-surface-container-high" />
        <div className="h-11 w-full animate-pulse rounded bg-surface-container" />
        <div className="h-4 w-28 animate-pulse rounded-sm bg-surface-container-high" />
        <div className="h-11 w-full animate-pulse rounded bg-surface-container" />
      </div>
      <div className="flex gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <div className="h-11 w-36 animate-pulse rounded bg-surface-container-high" />
        <div className="h-11 w-28 animate-pulse rounded bg-surface-container" />
      </div>
    </div>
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

function CopyIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1" />
      <path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.3-3.4" strokeLinecap="round" />
      <path d="M13 2.5v2.75h-2.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="3" rx="0.75" />
      <path d="M3.25 5.5V12.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V5.5" />
      <path d="M6.5 8.5h3" strokeLinecap="round" />
    </svg>
  );
}

function RestoreIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3 8a5 5 0 1 0 1.3-3.4" strokeLinecap="round" />
      <path d="M3 2.5v2.75h2.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M3.5 8.25 6.5 11.25 12.5 4.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XCircleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="8" cy="8" r="5.75" />
      <path d="M6 6l4 4M10 6l-4 4" strokeLinecap="round" />
    </svg>
  );
}

function SeatsIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.25" />
      <path d="M2.25 12.75a3.75 3.75 0 0 1 7.5 0" strokeLinecap="round" />
      <path d="M11 6.5h3M12.5 5v3" strokeLinecap="round" />
    </svg>
  );
}

function ColumnsIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="11" rx="1" />
      <path d="M6 2.5v11M10 2.5v11" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
    </svg>
  );
}
