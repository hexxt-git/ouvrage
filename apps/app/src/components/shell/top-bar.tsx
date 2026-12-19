import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle, DrawerTrigger } from "@ouvrage/ui/drawer";
import { Icon } from "@ouvrage/ui/icon";
import { Wordmark } from "@/components/brand/wordmark";
import { Navigation } from "./sidebar";

/** In place of the sidebar where there is no room for it: a thin bar whose button slides the navigation in. */
export function TopBar({ me }: { me: { name: string; email: string } | null }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    return (
        <header className="flex h-12 shrink-0 items-center gap-1.5 px-1.5 lg:hidden">
            <Drawer side="start" open={open} onOpenChange={(next) => setOpen(next)}>
                <DrawerTrigger
                    aria-label={t("nav.menu")}
                    className={buttonClass("ghost", "md", "size-11 px-0 text-ink hover:bg-ink/5")}
                >
                    <Icon name="menu" />
                </DrawerTrigger>
                <DrawerBackdrop />
                <DrawerContent
                    className="gap-7 overflow-y-auto p-3"
                    // A link to the page that is open doesn't change the address: the press itself closes it.
                    onClick={({ target }) => {
                        if (target instanceof Element && target.closest("a")) setOpen(false);
                    }}
                >
                    <DrawerTitle className="sr-only">{t("nav.menu")}</DrawerTitle>
                    <Wordmark className="mx-2 mt-2 w-40 shrink-0 text-ink opacity-85" />
                    <Navigation me={me} open />
                </DrawerContent>
            </Drawer>
            <Link
                to="/overview"
                aria-label="Ouvrage"
                className="rounded-sm py-2 opacity-85 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <Wordmark className="w-28 text-ink" />
            </Link>
        </header>
    );
}
