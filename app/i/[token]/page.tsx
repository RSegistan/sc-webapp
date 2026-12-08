import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestRsvp } from "@/app/i/guest-rsvp";
import { getGuestInvitation } from "@/lib/rsvp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private invitation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

export default async function InvitationPage({ params }: Props) {
  const { token } = await params;
  let invitation = null;
  try {
    invitation = await getGuestInvitation(token);
  } catch {
    notFound();
  }

  if (!invitation) {
    return (
      <main className="guest-page">
        <section className="invitation unavailable" aria-labelledby="unavailable-title">
          <h1 id="unavailable-title">Invitation unavailable</h1>
          <p>This private invitation link is no longer available.</p>
        </section>
      </main>
    );
  }

  return <GuestRsvp invitation={invitation} token={token} />;
}
