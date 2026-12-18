import { AUTH_BASE_PATH } from "@ouvrage/shared";

/** Accepts every Better Auth request in the page: Storybook has no API behind it. */
export function installFakeAuth() {
    const realFetch = window.fetch;
    window.fetch = async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input, location.href);
        return url.pathname.startsWith(AUTH_BASE_PATH) ? Response.json({}) : realFetch(input, init);
    };
}
