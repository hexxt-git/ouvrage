import { emailOTPClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { AUTH_BASE_PATH, LOCALE_HEADER } from "@ouvrage/shared";
import { i18n, localeOf } from "@/i18n";

export const authClient = createAuthClient({
    baseURL: `${window.location.origin}${AUTH_BASE_PATH}`,
    plugins: [organizationClient(), emailOTPClient()],
    fetchOptions: {
        // Being offline answers like any refusal, so every caller's `result.error` covers it.
        customFetchImpl: (input, init) =>
            fetch(input, init).catch(() => Response.json({ code: "NETWORK_ERROR" }, { status: 503 })),
        // Emails the server sends on this request are written in the interface's language.
        onRequest: (context) => {
            context.headers.set(LOCALE_HEADER, localeOf(i18n.resolvedLanguage));
            return context;
        },
    },
});

/** Better Auth answers with a code we can translate, and an English message we can fall back on. */
export type AuthError = { code?: string; message?: string; status?: number; statusText?: string };

/** Throws a Better Auth error so React Query and forms can catch it. */
export async function unwrap<T>(
    promise: Promise<{ data: T; error: null } | { data: null; error: AuthError }>,
) {
    const result = await promise;
    if (result.error)
        throw Object.assign(new Error(result.error.message ?? result.error.statusText), result.error);
    return result.data as T;
}
