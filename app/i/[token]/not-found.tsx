export default function InvitationNotFound() {
  return (
    <main className="guest-page">
      <section className="invitation unavailable" aria-labelledby="unavailable-title">
        <h1 id="unavailable-title">Invitation unavailable</h1>
        <p>This private invitation link is no longer available.</p>
      </section>
    </main>
  );
}
