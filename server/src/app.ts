import Fastify from "fastify";

// Builds the app without starting it, so tests can call it directly.
export function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV === "production" });

  app.get("/", async () => {
    return { message: "Hello from EvenOdds" };
  });

  // The image build sets COMMIT. The deploy script reads it back from here
  // to check that the new version is the one answering.
  app.get("/health", async () => {
    return { status: "ok", commit: process.env.COMMIT ?? "dev" };
  });

  return app;
}
