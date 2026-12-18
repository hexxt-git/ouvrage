import { Fragment, type ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Icon } from "@ouvrage/ui/icon";

const linkClass =
    "block truncate rounded-sm outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring";

const Separator = ({ className = "" }: { className?: string }) => (
    <li aria-hidden="true" className={`flex shrink-0 ${className}`}>
        <Icon name="chevron-down" className="-rotate-90 rtl:rotate-90" />
    </li>
);

/** The top of a page that sits under another: the way back, and where this is. It fills the panel's width. */
export function BreadcrumbBar({
    to,
    search,
    parent,
    trail = [],
    children,
    actions,
}: {
    to: LinkProps["to"];
    /** The part of `parent` this page belongs to. */
    search?: Record<string, string>;
    parent: string;
    /** The pages between `parent` and this one. */
    trail?: { to: LinkProps["to"]; params: Record<string, string>; name: ReactNode }[];
    /** This page's name, as its `h1`. */
    children: ReactNode;
    actions?: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <div className="-mx-7 -mt-7 flex h-18 shrink-0 items-center justify-between gap-4 border-b border-table-line px-7">
            <nav aria-label={t("nav.breadcrumb")} className="min-w-0">
                <ol className="flex items-center gap-2 font-display text-nav font-medium text-muted">
                    <li className="shrink-0">
                        <Link to={to} search={search as never} className={linkClass}>
                            {parent}
                        </Link>
                    </li>
                    {trail.map(({ to, params, name }) => (
                        <Fragment key={to}>
                            <Separator className="max-md:hidden" />
                            <li className="min-w-0 shrink-[4] max-md:hidden">
                                <Link to={to} params={params as never} className={linkClass}>
                                    {name}
                                </Link>
                            </li>
                        </Fragment>
                    ))}
                    <Separator />
                    <li aria-current="page" className="min-w-0 truncate font-semibold text-ink">
                        {children}
                    </li>
                </ol>
            </nav>
            {actions}
        </div>
    );
}
