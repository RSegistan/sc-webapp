export type TicketPurchase = "guest" | "host";

export type Attending = "dinner" | "party" | "both";
export type Attendance = Attending | "decline";
export type RsvpStatus = "unanswered" | "pending" | "confirmed" | "declined" | "not-approved";

export type AttendeeInput = {
  id?: string;
  name: string;
  dietary?: "keep" | "none" | "restriction";
  note?: string;
};

export type RsvpInput = {
  attendance: Attendance;
  ticketPurchase?: TicketPurchase | null;
  attendees: AttendeeInput[];
};

export type GuestInvitation = {
  seatAllowance: number;
  status: RsvpStatus;
  attendance: Attendance | null;
  ticketPurchase: TicketPurchase | null;
  attendees: { id: string; name: string; hasDietaryAnswer: boolean }[];
  canEdit: boolean;
  event: { venue: string; directionsUrl: string; afterParty: { name: string; venue: string; directionsUrl: string } };
};

export type HostInvitation = {
  id: string;
  label: string;
  token: string;
  seatAllowance: number;
  status: RsvpStatus;
  attendance: Attendance | null;
  ticketPurchase: TicketPurchase | null;
  listVersion: number;
  editRevision: number;
  /** ISO timestamp when withdrawn; null while the invitation is live. */
  withdrawnAt: string | null;
  attendees: {
    id: string;
    name: string;
    dietary: "none" | "restriction" | null;
    note: string | null;
  }[];
};

export type SetSeatAllowanceAction = {
  action: "set-seat-allowance";
  id: string;
  seatAllowance: number;
  editRevision: number;
};
