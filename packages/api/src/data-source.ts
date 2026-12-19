import "reflect-metadata";
import { DataSource, type DataSourceOptions } from "typeorm";
import { agentEntities } from "./entities/agent.js";
import { auditEntities } from "./entities/audit.js";
import { authEntities } from "./entities/auth.js";
import { documentEntities } from "./entities/document.js";
import { interviewEntities } from "./entities/interview.js";
import { logEntities } from "./entities/log.js";
import { organizationEntities } from "./entities/organization.js";
import { projectEntities } from "./entities/project.js";
import { env } from "./env.js";
import { migrations } from "./migrations/index.js";

export const entities = [
    ...authEntities,
    ...organizationEntities,
    ...logEntities,
    ...projectEntities,
    ...documentEntities,
    ...interviewEntities,
    ...agentEntities,
    ...auditEntities,
];

export function dataSourceOptions(url = env.DATABASE_URL): DataSourceOptions {
    return {
        type: "postgres",
        url,
        entities,
        migrations,
        synchronize: false,
        migrationsRun: false,
        // gen_random_uuid() is built into Postgres 13+: no extension to install.
        uuidExtension: "pgcrypto",
        installExtensions: false,
        logging: env.TYPEORM_LOGGING === "true",
        extra: { max: 10, connectionTimeoutMillis: 10_000, statement_timeout: 15_000 },
    };
}

export function createDataSource(url?: string) {
    return new DataSource(dataSourceOptions(url));
}

export const AppDataSource = createDataSource();
