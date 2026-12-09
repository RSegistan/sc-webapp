import { card, headingPlate } from "@/app/ui/classes";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Host sign in" };

export default function HostSignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-page-margin py-section">
      <section className={`${card} flex w-full max-w-md flex-col gap-gutter-xl p-gutter-xl sm:p-10`}>
        <div className="flex flex-col gap-gutter-md">
          <p className="font-mono text-mono-sm text-on-surface-variant">New Year’s Eve</p>
          <h1 className={`${headingPlate} font-display text-headline-lg-mobile sm:text-headline-lg`}>Host sign in</h1>
        </div>
        <SignInForm />
      </section>
    </main>
  );
}
