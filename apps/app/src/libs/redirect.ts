/** The pages that send someone signed in away. */
export const SIGNED_OUT = /\/(sign-in|sign-up|verify|forgot-password|reset-password)\/?$/;

/**
 * Only an in-app path survives: never another origin (`//evil.example`) or a scheme, nor a signed-out page, which
 * would lead back here for ever.
 */
export function safeRedirect(value: unknown): string | undefined {
    return typeof value === "string" &&
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !value.startsWith("/\\") &&
        !SIGNED_OUT.test(new URL(value, "http://localhost").pathname)
        ? value
        : undefined;
}

export type AuthSearch = { redirect?: string; email?: string };

export const validateAuthSearch = (search: Record<string, unknown>): AuthSearch => ({
    redirect: safeRedirect(search.redirect),
    email: typeof search.email === "string" ? search.email : undefined,
});
