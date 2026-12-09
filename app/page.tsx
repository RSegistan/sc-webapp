import { card, headingPlate } from "@/app/ui/classes";

export const metadata = { title: "Private invitation", description: "A private event invitation." };

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-editorial items-center px-page-margin py-section">
      <section className={`${card} flex w-full flex-col items-start gap-gutter-lg p-gutter-xl`}>
        <h1 className={`${headingPlate} font-display text-display-lg-mobile md:text-display-lg`}>Private invitation</h1>
        <p className="font-body text-body-lg text-on-surface-variant">Open the invitation link you received to view event details and respond.</p>
      </section>
    </main>
  );
}
