import "./env-check.js";
import {
    AppDataSource,
    env,
    logger,
    startAuditing,
    startLiveListener,
    startReading,
    startReviewer,
    storage,
} from "@ouvrage/api";
import { createApp } from "./app.js";

await AppDataSource.initialize();
// In production `pnpm --filter @ouvrage/server migrate` runs before the server starts.
if (env.NODE_ENV === "development") {
    for (const migration of await AppDataSource.runMigrations({ transaction: "each" })) {
        logger.info("dev: migration ran", { migration: migration.name });
    }
}
await storage
    .ensureBucket()
    .catch((error: unknown) => logger.error("storage: bucket unavailable", { error }));
const live = startLiveListener(env.DATABASE_URL);
const reading = startReading();
const auditing = startAuditing();
const reviewer = startReviewer();

const server = createApp().listen(env.PORT, () => logger.info("server listening", { port: env.PORT }));
server.on("error", (error) => {
    logger.error("server: cannot listen", { port: env.PORT, error });
    process.exit(1);
});

let shuttingDown = false;
async function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("shutdown", { signal });
    // Open live streams would hold close() forever.
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    reading.stop();
    auditing.stop();
    await reviewer.stop();
    await live.stop();
    await AppDataSource.destroy().catch(() => {});
    process.exit(0);
}

for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => void shutdown(signal));
process.on("unhandledRejection", (error) => logger.error("unhandled rejection", { error }));
