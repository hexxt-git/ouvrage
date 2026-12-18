import { useTranslation } from "react-i18next";
import type { DocumentKind, Person } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack } from "@ouvrage/ui/table";
import { KIND_ICONS } from "./kind-icons";

/** The project while it is being set up: what it is about, over a sheet for each of its documents. */
export function ProjectPreview({
    name,
    client,
    brief,
    kinds,
    people,
}: {
    name: string;
    client: string;
    brief: string;
    kinds: DocumentKind[];
    people: Person[];
}) {
    const { t } = useTranslation();
    return (
        <div
            aria-hidden="true"
            className="relative hidden min-w-0 flex-1 flex-col gap-8 overflow-hidden rounded-br-panel bg-brand px-10 pt-11 font-display text-brand-ink lg:flex"
        >
            <span className="absolute top-[18%] left-0 h-[22%] w-[26%] bg-graphite/7" />
            <span className="absolute top-0 left-[26%] h-[18%] w-[34%] bg-graphite/7" />
            <span className="absolute right-0 bottom-[12%] h-[24%] w-[22%] bg-graphite/7" />
            <div className="relative flex shrink-0 flex-col gap-3">
                <div className="flex items-start justify-between gap-6">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        {name ? (
                            <span className="line-clamp-2 text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] wrap-anywhere text-ink">
                                {name}
                            </span>
                        ) : (
                            <Blank className="my-1.5 h-6 w-3/5" />
                        )}
                        {client ? (
                            <span className="truncate text-subtitle font-semibold">{client}</span>
                        ) : (
                            <Blank className="my-1 h-3 w-1/4" />
                        )}
                    </div>
                    <AvatarStack people={people} className="shrink-0" />
                </div>
                {brief && (
                    <span className="line-clamp-4 max-w-160 text-sm leading-5.5 font-medium wrap-anywhere whitespace-pre-line">
                        {brief}
                    </span>
                )}
            </div>
            <div className="relative flex min-h-0 flex-col gap-3">
                <span className="text-subtitle font-semibold text-ink">
                    {kinds.length
                        ? t("projects.documents", { count: kinds.length })
                        : t("projects.documentsTitle")}
                </span>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4">
                    {kinds.map((kind) => (
                        <Sheet key={kind} kind={kind} />
                    ))}
                    {!kinds.length &&
                        [1, 2, 3].map((blank) => (
                            <span
                                key={blank}
                                className="aspect-3/4 rounded-lg border-2 border-dashed border-ink/15"
                            />
                        ))}
                </div>
            </div>
        </div>
    );
}

/** A document not written yet. Paper stays white in dark mode. */
function Sheet({ kind }: { kind: DocumentKind }) {
    const { t } = useTranslation();
    return (
        <span className="flex aspect-3/4 flex-col gap-3 overflow-hidden rounded-lg bg-white p-4 text-[#111315]">
            <Icon name={KIND_ICONS[kind]} className="text-[#42474c]" />
            <span className="text-sm leading-4.5 font-bold text-balance">{t(`documentKinds.${kind}`)}</span>
            <span className="flex flex-col gap-2">
                {["w-full", "w-11/12", "w-full", "w-2/3"].map((width, line) => (
                    <span key={line} className={cn("h-1.5 rounded-xs bg-[#e8ebee]", width)} />
                ))}
            </span>
        </span>
    );
}

/** Stands for an answer not given yet; unlike loading, it holds still. */
const Blank = ({ className }: { className: string }) => (
    <Skeleton className={cn("animate-none bg-ink/10", className)} />
);
