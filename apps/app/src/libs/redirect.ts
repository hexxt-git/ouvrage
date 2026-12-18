/** Only an in-app path survives: never another origin (`//evil.example`) or a scheme. */
export function safeRedirect(value: unknown): string | undefined {
    return typeof value === "string" &&
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !value.startsWith("/\\")
        ? value
        : undefined;
}

export type AuthSearch = { redirect?: string; email?: string };

export const validateAuthSearch = (search: Record<string, unknown>): AuthSearch => ({
    redirect: safeRedirect(search.redirect),
    email: typeof search.email === "string" ? search.email : undefined,
});
