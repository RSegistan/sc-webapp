import { card, headingPlate } from "@/app/ui/classes";

export default function InvitationNotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-editorial items-center px-page-margin py-section">
      <section className={`${card} flex w-full flex-col items-start gap-gutter-lg p-gutter-xl`} aria-labelledby="unavailable-title">
        <h1 id="unavailable-title" className={`${headingPlate} font-display text-display-lg-mobile md:text-display-lg`}>
          Invitation unavailable
        </h1>
        <p className="font-body text-body-lg text-on-surface-variant">This private invitation link is no longer available.</p>
      </section>
    </main>
  );
}
