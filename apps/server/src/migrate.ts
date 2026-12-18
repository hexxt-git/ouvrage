import "./env-check.js";
import pg from "pg";
import { createDataSource, env, logger } from "@ouvrage/api";

/** The advisory lock makes a second instance wait instead of racing. */
const LOCK_KEY = 70_1218;

async function main() {
    const lock = new pg.Client({ connectionString: env.DATABASE_URL });
    await lock.connect();
    await lock.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    try {
        const db = createDataSource(env.DATABASE_URL);
        await db.initialize();
        try {
            const ran = await db.runMigrations({ transaction: "each" });
            for (const migration of ran) logger.info("migrate: ran", { migration: migration.name });
            if (ran.length === 0) logger.info("migrate: schema is up to date");
        } finally {
            await db.destroy();
        }
    } finally {
        await lock.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => {});
        await lock.end();
    }
}

main().catch((error) => {
    logger.error("migrate: failed", { error });
    process.exit(1);
});
