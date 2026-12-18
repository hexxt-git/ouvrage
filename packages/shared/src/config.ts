export const AUTH_BASE_PATH = "/api/auth";
export const TRPC_BASE_PATH = "/api/trpc";

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const OTP_LENGTH = 6;

/** The request header that tells the server which language to write emails in. */
export const LOCALE_HEADER = "x-ouvrage-locale";
