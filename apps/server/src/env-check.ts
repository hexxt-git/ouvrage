import { EnvError, validateEnv } from "@ouvrage/api/env";
import { logger } from "@ouvrage/api/log";

// Imported first by the entry points, so it runs before @ouvrage/api builds its data source and auth.
try {
    validateEnv();
} catch (error) {
    if (!(error instanceof EnvError)) throw error;
    logger.error("environment invalid", { problems: error.message });
    process.exit(1);
}
