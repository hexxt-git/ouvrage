import { createAuthClient } from "better-auth/react";
import { AUTH_BASE_PATH } from "@ouvrage/shared";

export const authClient = createAuthClient({
    baseURL: `${window.location.origin}${AUTH_BASE_PATH}`,
});
