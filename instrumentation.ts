export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEON_VERIFY_SERVICES === "1") {
    const { verifyNeonServices } = await import("./lib/neon-services");
    await verifyNeonServices();
  }
}
