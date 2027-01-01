import { buildApp } from "./app.ts";

const app = buildApp();

// Docker sends SIGTERM when it stops a container. Finish open requests, then exit.
process.on("SIGTERM", async () => {
  await app.close();
  process.exit(0);
});

await app.listen({ host: "0.0.0.0", port: 8000 });
