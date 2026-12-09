import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getHostSession } from "@/lib/auth";
import { listHosts } from "@/lib/hosts";
import { generateHostPassword } from "@/lib/hosts-contract";
import { HostsManager } from "./hosts-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage hosts" };

export default async function HostManagementPage() {
  const session = await getHostSession(await headers());
  if (!session) redirect("/host/sign-in");
  const hosts = await listHosts();
  return (
    <HostsManager
      currentHostId={session.user.id}
      initialHosts={hosts}
      initialPassword={generateHostPassword()}
    />
  );
}
