"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { alertMessage, buttonSecondary } from "@/app/ui/classes";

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
    <div className="flex flex-col items-end gap-gutter-sm">
      <button type="button" onClick={signOut} disabled={status === "pending"} className={buttonSecondary}>
        {status === "pending" ? "Signing out…" : "Sign out"}
      </button>
      {status === "error" && <p role="alert" className={alertMessage}>Sign out failed. Try again.</p>}
    </div>
  );
}
