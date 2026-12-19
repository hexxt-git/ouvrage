import { useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { KnowledgeRef } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandGroupLabel,
    CommandInput,
    CommandItem,
    CommandList,
} from "@ouvrage/ui/command";
import { FileIcon } from "@ouvrage/ui/file-icon";
import { FileInputTrigger } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { SourceIcon, SourceKind } from "@/components/knowledge/source-parts";
import { localeOf } from "@/i18n";
import { useSettled } from "@/libs/use-settled";
import { useTRPC } from "@/trpc";

export type PickedEntry = KnowledgeRef & { title: string };

const SKELETONS = ["w-44", "w-56", "w-36", "w-48"];

/**
 * Where to look for the answer to the question on screen: what the knowledge base already has, what is tagged with
 * the project first, or a new file. Goes inside the `FileInput` that takes the file.
 */
export function AnswerSource({
    projectId,
    disabled,
    onPick,
    className,
}: {
    projectId: string;
    disabled: boolean;
    onPick: (entry: PickedEntry) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    return (
        <Popover open={open} onOpenChange={(next) => setOpen(next)}>
            <PopoverTrigger
                disabled={disabled}
                className={buttonClass(
                    "ghost",
                    "md",
                    cn("group/source gap-1.5 data-open:bg-hover", className),
                )}
            >
                {t("interview.useFile")}
                <Icon
                    name="chevron-down"
                    className="size-4 transition-[rotate] duration-200 group-data-open/source:rotate-180 motion-reduce:transition-none"
                />
            </PopoverTrigger>
            <PopoverContent
                side="top"
                align="start"
                aria-label={t("interview.useFile")}
                className="flex max-h-[min(28rem,var(--available-height))] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden p-0"
            >
                {/* Enter without a match would submit the form around it. */}
                <div
                    className="flex min-h-0 flex-1 flex-col"
                    onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                >
                    <Entries
                        projectId={projectId}
                        onPick={(entry) => {
                            setOpen(false);
                            onPick(entry);
                        }}
                    />
                </div>
                <div className="shrink-0 border-t border-table-line p-1.5">
                    <FileInputTrigger
                        variant="ghost"
                        onClick={() => setOpen(false)}
                        className="h-11 w-full justify-start gap-3 px-2.5 text-[15px] tracking-normal text-ink-soft focus-visible:ring-offset-0 focus-visible:ring-inset"
                    >
                        <span className="flex w-8 justify-center">
                            <Icon name="upload" />
                        </span>
                        {t("interview.source.upload")}
                    </FileInputTrigger>
                </div>
            </PopoverContent>
        </Popover>
    );
}

function Entries({ projectId, onPick }: { projectId: string; onPick: (entry: PickedEntry) => void }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const locale = localeOf(i18n.resolvedLanguage);
    const [typed, setTyped] = useState("");
    const query = useSettled(typed.trim(), 200);
    const sources = useInfiniteQuery(
        trpc.knowledge.sources.infiniteQueryOptions({}, { getNextPageParam: (page) => page.next }),
    );
    const own = useInfiniteQuery(
        trpc.knowledge.entries.infiniteQueryOptions({ locale }, { getNextPageParam: (page) => page.next }),
    );
    const search = useQuery(
        trpc.knowledge.search.queryOptions(
            { query, locale },
            { enabled: query !== "", placeholderData: keepPreviousData },
        ),
    );
    const isHere = ({ projects }: { projects: { id: string }[] }) =>
        projects.some(({ id }) => id === projectId);
    const company = (
        query
            ? search.data?.company.map(({ item }) => item)
            : sources.data?.pages
                  .flatMap(({ entries }) => entries)
                  .sort((a, b) => Number(isHere(b)) - Number(isHere(a)))
    )?.filter(({ status }) => status === "ready");
    const ouvrage = query
        ? search.data?.ouvrage.map(({ item }) => item)
        : own.data?.pages.flatMap(({ entries }) => entries);
    const failed = query ? search.isError : sources.isError || own.isError;
    const loading = !failed && (!company || !ouvrage);
    const last = query ? null : sources.hasNextPage ? sources : own.hasNextPage ? own : null;
    return (
        <Command
            filter={false}
            query={typed}
            onQueryChange={(next) => setTyped(next)}
            status={loading ? "loading" : failed ? "error" : "idle"}
            onLoadMore={() => {
                if (last && !last.isFetching) void last.fetchNextPage();
            }}
            className="flex min-h-0 flex-1 flex-col"
        >
            <CommandInput aria-label={t("knowledge.search")} placeholder={t("knowledge.search")} autoFocus />
            <CommandEmpty>
                {loading ? null : t(failed ? "knowledge.failed" : "knowledge.noMatch")}
            </CommandEmpty>
            <CommandList aria-label={t("nav.knowledgeBase")}>
                {loading &&
                    SKELETONS.map((width) => (
                        <div key={width} aria-hidden="true" className="flex h-12 items-center gap-3 px-2.5">
                            <Skeleton className="h-10 w-8" />
                            <Skeleton className={width} />
                        </div>
                    ))}
                {!loading && !!company?.length && (
                    <CommandGroup>
                        <CommandGroupLabel>{t("knowledge.company")}</CommandGroupLabel>
                        {company.map((source) => (
                            <CommandItem
                                key={source.id}
                                value={`company/${source.id}`}
                                label={source.title}
                                onSelect={() =>
                                    onPick({ origin: "company", id: source.id, title: source.title })
                                }
                            >
                                <SourceIcon file={source.file} />
                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate text-[15px] leading-5 font-semibold text-ink">
                                        {source.title}
                                    </span>
                                    <span className="truncate text-[13px] leading-4.5 font-medium text-muted">
                                        <SourceKind file={source.file} />
                                        {isHere(source) && ` · ${t("interview.source.here")}`}
                                    </span>
                                </span>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
                {!loading && !!ouvrage?.length && (
                    <CommandGroup>
                        <CommandGroupLabel>{t("knowledge.ouvrage")}</CommandGroupLabel>
                        {ouvrage.map(({ id, title, area }) => (
                            <CommandItem
                                key={id}
                                value={`ouvrage/${id}`}
                                label={title}
                                onSelect={() => onPick({ origin: "ouvrage", id, title })}
                            >
                                <FileIcon glyph="book" />
                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate text-[15px] leading-5 font-semibold text-ink">
                                        {title}
                                    </span>
                                    <span className="truncate text-[13px] leading-4.5 font-medium text-muted">
                                        {t(`knowledge.areas.${area}`)}
                                    </span>
                                </span>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
            </CommandList>
        </Command>
    );
}
