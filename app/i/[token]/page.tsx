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
  const invitation = await getGuestInvitation(token);
  if (!invitation) notFound();

  return <GuestRsvp invitation={invitation} token={token} />;
}
