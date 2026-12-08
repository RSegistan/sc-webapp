export const RSVP_CUTOFF = new Date("2026-12-16T04:59:00.000Z");

export function guestCanEdit(now = new Date()) {
  const override = process.env.NODE_ENV !== "production" && process.env.RSVP_TEST_NOW;
  return new Date(override || now).getTime() < RSVP_CUTOFF.getTime();
}

export function guestEventDetails() {
  return {
    venue: process.env.EVENT_VENUE ?? "P.H. Chaquira Plaza, Apartment 12 A, Panama City",
    directionsUrl: process.env.EVENT_DIRECTIONS_URL ?? "https://maps.app.goo.gl/QsmbpwurjYRhVJJN7",
  };
}
