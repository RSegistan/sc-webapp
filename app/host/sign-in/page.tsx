import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Host sign in" };

export default function HostSignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-5 py-12 text-[#E3D5BB]">
      <section className="w-full max-w-md rounded-2xl border border-[#8A0A23]/60 bg-[#10090b] p-7 shadow-2xl sm:p-10">
        <p className="mb-2 text-sm uppercase tracking-[0.24em] text-[#E2E0DA]">New Year’s Eve</p>
        <h1 className="mb-7 text-5xl text-[#8A0A23] [font-family:var(--font-lovers-quarrel)]">Host sign in</h1>
        <SignInForm />
      </section>
    </main>
  );
}
