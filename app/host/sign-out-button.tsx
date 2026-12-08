"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  async function signOut() {
    setStatus("pending");
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign-out failed");
      router.replace("/host/sign-in");
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  return (
    <div>
      <button type="button" onClick={signOut} disabled={status === "pending"} className="rounded-lg border border-[#E3D5BB]/40 px-4 py-2 text-sm hover:border-[#E3D5BB]">
        {status === "pending" ? "Signing out…" : "Sign out"}
      </button>
      {status === "error" && <p role="alert">Sign out failed. Try again.</p>}
    </div>
  );
}
