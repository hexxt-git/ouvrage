import { z } from "zod";
import { newPasswordSchema } from "@ouvrage/shared";

// An empty variable reads as unset.
const unset = (value: unknown) => (value === "" ? undefined : value);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(unset, schema.optional());
const withDefault = <T extends z.ZodType>(schema: T, fallback: z.output<T>) =>
    z.preprocess(
        unset,
        schema.optional().transform((value) => value ?? fallback),
    );

const postgresUrl = z
    .string()
    .refine((value) => /^postgres(ql)?:\/\/\S+$/.test(value), "must be a postgres:// URL");
const httpUrl = z.url({ protocol: /^https?$/, error: "must be an http(s) URL" });

const fields = {
    NODE_ENV: optional(z.enum(["production", "development", "test"])),
    PORT: withDefault(z.coerce.number().int().min(1).max(65535), 4460),
    PUBLIC_URL: withDefault(httpUrl, "http://localhost:5190"),
    DATABASE_URL: withDefault(postgresUrl, "postgres://postgres:postgres@localhost:5433/ouvrage"),
    AUTH_SECRET: optional(z.string().min(32, "must be at least 32 characters")),
    S3_ENDPOINT: withDefault(httpUrl, "http://localhost:9010"),
    S3_PUBLIC_ENDPOINT: optional(httpUrl),
    S3_ACCESS_KEY_ID: withDefault(z.string(), "ouvrage"),
    S3_SECRET_ACCESS_KEY: withDefault(z.string(), "ouvrage-dev-secret"),
    S3_BUCKET: withDefault(z.string(), "files"),
    S3_REGION: withDefault(z.string(), "us-east-1"),
    OPENROUTER_API_KEY: optional(z.string().startsWith("sk-or-", "must be an OpenRouter key")),
    AGENT_MODEL: optional(z.string()),
    PLUNK_API_KEY: optional(z.string().startsWith("sk_", "must be a Plunk secret key")),
    EMAIL_FROM: withDefault(z.email(), "noreply@ouvrage.hexxt.dev"),
    EMAIL_FROM_NAME: withDefault(z.string().min(1), "Ouvrage"),
    AUTH_DEV_CODE: optional(z.string().regex(/^\d{6}$/, "must be six digits")),
    SEED_PASSWORD: optional(newPasswordSchema),
    TYPEORM_LOGGING: withDefault(z.enum(["true", "false"]), "false"),
};

const lenient = z.object(fields);
export type Env = z.output<typeof lenient>;

const serverEnv = z
    .object({
        ...fields,
        AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
    })
    .superRefine((value, ctx) => {
        if (value.NODE_ENV !== "production") return;
        if (!value.PLUNK_API_KEY)
            ctx.addIssue({ code: "custom", path: ["PLUNK_API_KEY"], message: "is required in production" });
        if (value.AUTH_DEV_CODE)
            ctx.addIssue({
                code: "custom",
                path: ["AUTH_DEV_CODE"],
                message: "must not be set in production",
            });
    });

export class EnvError extends Error {
    name = "EnvError";
}

/** Lists every missing or invalid variable, never their values. */
export function validateEnv(source: NodeJS.ProcessEnv = process.env) {
    const result = serverEnv.safeParse(source);
    if (result.success) return result.data;
    const lines = result.error.issues.map((issue) => {
        const name = String(issue.path[0] ?? "environment");
        return `  ${name}: ${source[name] === undefined ? "is not set" : issue.message}`;
    });
    throw new EnvError(`Invalid environment:\n${lines.join("\n")}`);
}

/** Each read parses the variable as it is now, so a test that sets `process.env` sees it. */
export const env: Env = new Proxy({} as Env, {
    get: (_, name: string) => fields[name as keyof Env]?.parse(process.env[name]),
});

export const publicUrl = () => env.PUBLIC_URL.replace(/\/$/, "");
