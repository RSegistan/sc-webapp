import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const invitations = pgTable("invitations", {
  id: uuid("id").defaultRandom().primaryKey(),
  label: text("label").notNull(),
  token: text("token").notNull().unique(),
  seatAllowance: integer("seat_allowance").notNull(),
  status: text("status").$type<"unanswered" | "pending" | "confirmed" | "declined" | "not-approved">().notNull().default("unanswered"),
  attendance: text("attendance").$type<"dinner" | "party" | "both" | "decline">(),
  ticketPurchase: text("ticket_purchase").$type<"guest" | "host">(),
  listVersion: integer("list_version").notNull().default(0),
  editRevision: integer("edit_revision").notNull().default(0),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("invitations_withdrawn_created_idx").on(table.withdrawnAt, table.createdAt, table.id)]);

export const rsvps = pgTable("rsvps", {
  id: uuid("id").defaultRandom().primaryKey(),
  invitationId: uuid("invitation_id").notNull().unique().references(() => invitations.id, { onDelete: "cascade" }),
});

export const attendees = pgTable("attendees", {
  id: uuid("id").defaultRandom().primaryKey(),
  rsvpId: uuid("rsvp_id").notNull().references(() => rsvps.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  name: text("name").notNull(),
  dietary: text("dietary").$type<"none" | "restriction">(),
  note: text("note"),
}, (table) => [uniqueIndex("attendees_rsvp_position_idx").on(table.rsvpId, table.position)]);
