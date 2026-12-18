import { redirect as redirectTo } from "@tanstack/react-router";
import type { RouterContext } from "@/routes/__root";
import type { AuthSearch } from "./redirect";

/** Guards a page for signed-out people: anyone signed in goes on to where they were heading, or to the app. */
export async function requireSignedOut({
    context: { queryClient, trpc },
    search,
}: {
    context: RouterContext;
    search: AuthSearch;
}) {
    const signedIn = await queryClient.fetchQuery({
        queryKey: ["auth", "signedIn"],
        queryFn: () =>
            queryClient.fetchQuery({ ...trpc.me.queryOptions(), retry: false }).then(
                () => true,
                () => false,
            ),
        // Only "no" is remembered, so that going from one of these pages to the next doesn't wait. A remembered "yes"
        // would bounce back and forth with `_authed` once the session has ended.
        staleTime: ({ state }) => (state.data === false ? 60_000 : 0),
    });
    if (signedIn) throw redirectTo({ to: search.redirect ?? "/", replace: true });
}
