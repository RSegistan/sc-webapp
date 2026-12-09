"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { alertMessage, buttonPrimary, fieldInput, fieldLabel } from "@/app/ui/classes";

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/sign-in/username", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
      });
      if (!response.ok) {
        if (response.status === 429) setError("Too many sign-in attempts. Try again in a minute.");
        else if (response.status >= 500) setError("Sign-in is unavailable right now. Try again shortly.");
        else setError("That username or password didn’t work. Try again.");
        return;
      }
      router.replace("/host");
      router.refresh();
    } catch {
      setError("Sign in is unavailable right now. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-gutter-lg">
      <label className={fieldLabel}>
        <span>Username</span>
        <input name="username" autoComplete="username" required className={fieldInput} />
      </label>
      <label className={fieldLabel}>
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" required className={fieldInput} />
      </label>
      {error && <p role="alert" className={alertMessage}>{error}</p>}
      <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
