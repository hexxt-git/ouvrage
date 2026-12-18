export const AUTH_BASE_PATH = "/api/auth";
export const TRPC_BASE_PATH = "/api/trpc";

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const PASSWORD_MIN_LENGTH = 8;
