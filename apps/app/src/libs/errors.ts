import type { TFunction } from "i18next";

/** A translated message for a Better Auth error code, or its own message, or a generic one. */
export function errorMessage(t: TFunction, error: unknown, values: Record<string, string> = {}): string {
    const { code, message, status } = (error ?? {}) as { code?: string; message?: string; status?: number };
    const key = status === 429 ? "TOO_MANY_REQUESTS" : code;
    if (key && t(`errors.${key}` as never, { ...values, defaultValue: "" }))
        return t(`errors.${key}` as never, values);
    return message ? t("common.failed", { message }) : t("common.tryAgain");
}
