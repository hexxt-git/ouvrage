import "./env-check.js";
import { createDataSource, env, logger, seedWorkspace } from "@ouvrage/api";

async function main() {
    if (!env.SEED_PASSWORD) {
        logger.info("seed: skipped, SEED_PASSWORD is unset");
        return;
    }
    const db = createDataSource(env.DATABASE_URL);
    await db.initialize();
    try {
        const created = await seedWorkspace(db, env.SEED_PASSWORD);
        logger.info(created ? "seed: workspace created" : "seed: workspace is already there");
    } finally {
        await db.destroy();
    }
}

main().catch((error) => {
    logger.error("seed: failed", { error });
    process.exit(1);
});
