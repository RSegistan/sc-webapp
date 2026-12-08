import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getHostSession } from "@/lib/auth";
import { getAuthEnv } from "@/lib/env";
import { listInvitations } from "@/lib/rsvp";
import { HostDashboard } from "./host-dashboard";
import "./host-dashboard.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Host dashboard" };

export default async function HostPage() {
  const session = await getHostSession(await headers());
  if (!session) redirect("/host/sign-in");
  const invitations = await listInvitations();
  return <HostDashboard initialInvitations={invitations} origin={new URL(getAuthEnv().BETTER_AUTH_URL).origin} />;
}
