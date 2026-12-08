import { getEventEnv } from "./env";

export const RSVP_CUTOFF = new Date("2026-12-16T04:59:00.000Z");

export function guestCanEdit(now = new Date()) {
  const { RSVP_TEST_NOW } = getEventEnv();
  return new Date(RSVP_TEST_NOW ?? now).getTime() < RSVP_CUTOFF.getTime();
}

export function guestEventDetails() {
  const { EVENT_VENUE, EVENT_DIRECTIONS_URL } = getEventEnv();
  return {
    afterParty: {
      name: "Midnight Count Down",
      venue: "W Panama",
      directionsUrl: "https://share.google/XT5p0sjfLQgLjDFpR",
    },
    venue: EVENT_VENUE ?? "P.H. Chaquira Plaza, Apartment 12 A, Panama City",
    directionsUrl: EVENT_DIRECTIONS_URL ?? "https://maps.app.goo.gl/QsmbpwurjYRhVJJN7",
  };
}
