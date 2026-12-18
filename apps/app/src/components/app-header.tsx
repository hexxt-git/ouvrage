import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { authClient } from "@/libs/auth-client";
import { LanguageSelect } from "./language-select";
import { ThemeSwitch } from "./theme-switch";

export function AppHeader({ name, live }: { name: string; live: boolean }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    return (
        <header className="border-b border-line bg-surface">
            <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
                <span className="font-semibold text-brand">{t("app.name")}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted" role="status">
                    <span
                        aria-hidden="true"
                        className={live ? "size-2 rounded-full bg-brand" : "size-2 rounded-full bg-line"}
                    />
                    {live ? t("documents.live") : t("documents.connecting")}
                </span>
                <div className="ms-auto flex flex-wrap items-center gap-3">
                    <ThemeSwitch />
                    <LanguageSelect />
                    <span className="text-sm text-muted">{name}</span>
                    <Button
                        variant="secondary"
                        onClick={async () => {
                            await authClient.signOut();
                            queryClient.clear();
                            await navigate({ to: "/sign-in" });
                        }}
                    >
                        {t("nav.signOut")}
                    </Button>
                </div>
            </div>
        </header>
    );
}
