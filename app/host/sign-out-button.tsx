"use client";

import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" });
    router.replace("/host/sign-in");
    router.refresh();
  }
  return <button type="button" onClick={signOut} className="rounded-lg border border-[#E3D5BB]/40 px-4 py-2 text-sm hover:border-[#E3D5BB]">Sign out</button>;
}
