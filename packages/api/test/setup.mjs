import { createDataSource } from "../dist/index.js";

/** Runs once, before the files, which share one database and run side by side. */
export async function globalSetup() {
    const url = process.env.TEST_DATABASE_URL;
    if (!url) return;
    const db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    await db.destroy();
}
