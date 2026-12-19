import "./env-check.js";
import { createDataSource, env, logger, seedContent, seedWorkspace, storage } from "@ouvrage/api";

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
        await storage.ensureBucket();
        const added = await seedContent(db, storage);
        logger.info(added ? `seed: ${added} projects, sources and audits added` : "seed: nothing new to add");
    } finally {
        await db.destroy();
    }
}

main().catch((error) => {
    logger.error("seed: failed", { error });
    process.exit(1);
});
