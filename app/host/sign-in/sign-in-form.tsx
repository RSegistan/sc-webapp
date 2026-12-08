"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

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
    <form method="post" onSubmit={submit} className="space-y-5">
      <label className="block space-y-2 text-sm">
        <span>Username</span>
        <input name="username" autoComplete="username" required className="w-full rounded-lg border border-[#E3D5BB]/30 bg-black px-4 py-3 text-base outline-none focus:border-[#8A0A23]" />
      </label>
      <label className="block space-y-2 text-sm">
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" required className="w-full rounded-lg border border-[#E3D5BB]/30 bg-black px-4 py-3 text-base outline-none focus:border-[#8A0A23]" />
      </label>
      {error && <p role="alert" className="text-sm text-[#f0a4af]">{error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-lg bg-[#8A0A23] px-4 py-3 font-semibold text-white hover:bg-[#a10d2b] disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
