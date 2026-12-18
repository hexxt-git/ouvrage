import { typeormAdapter } from "@hedystia/better-auth-typeorm";
import { betterAuth } from "better-auth";
import type { DataSource } from "typeorm";
import { AUTH_BASE_PATH, PASSWORD_MIN_LENGTH } from "@ouvrage/shared";
import { AppDataSource } from "./data-source.js";
import { env, publicUrl } from "./env.js";
import { log } from "./log.js";

/** The migrations own the schema: the adapter never issues DDL of its own. */
export function createAuth(dataSource: DataSource) {
    return betterAuth({
        database: typeormAdapter(dataSource),
        baseURL: publicUrl(),
        basePath: AUTH_BASE_PATH,
        secret: env.AUTH_SECRET,
        trustedOrigins: [publicUrl()],
        logger: {
            log: (level, message, ...args) => log(level, `auth: ${message}`, args.length ? { args } : {}),
        },
        rateLimit: { enabled: env.NODE_ENV === "production", storage: "database" },
        emailAndPassword: { enabled: true, minPasswordLength: PASSWORD_MIN_LENGTH },
        session: { expiresIn: 30 * 24 * 60 * 60, cookieCache: { enabled: true, maxAge: 5 * 60 } },
    });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth["$Infer"]["Session"];

export const auth = createAuth(AppDataSource);
