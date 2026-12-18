import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { tagLink, type Tag, type TagKind } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { Avatar } from "@ouvrage/ui/table";
import {
    TriggerMenu,
    TriggerMenuContent,
    TriggerMenuEmpty,
    TriggerMenuItem,
    TriggerMenuList,
    type TriggerMenuDataItem,
} from "@ouvrage/ui/trigger-menu";
import { DocumentIcon } from "@/components/projects/document-icon";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { adapterFor } from "./adapter";

/** Typing @ tags someone of the workspace, and # a project or a document. */
export function TagMenu({ editor }: { editor: Editor }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { id: projectId } = useParams({ strict: false });
    const [adapter] = useState(() => adapterFor(editor));
    /** The tags found so far, by address. */
    const found = useRef(new Map<string, Tag>());

    const search = (kind: TagKind) => async (query: string) => {
        const tags = await queryClient.fetchQuery(
            trpc.tags.search.queryOptions(
                { kind, query, projectId, locale: localeOf(i18n.resolvedLanguage) },
                { staleTime: 30_000 },
            ),
        );
        return tags.map((tag) => {
            const { href, label } = tagLink(tag);
            found.current.set(href, tag);
            return { value: href, label: label.slice(1) };
        });
    };

    return (
        <TriggerMenu
            editor={adapter}
            triggers={[
                { char: "@", items: search("people"), spaces: 2 },
                { char: "#", items: search("things"), spaces: 3, pattern: /[^#]/ },
            ]}
            onSelect={(href, details) => {
                details.preventDefault();
                const { start, end } = details.match;
                editor
                    .chain()
                    .focus()
                    .deleteRange({ from: start, to: end })
                    .insertContent([
                        {
                            type: "text",
                            text: tagLink(found.current.get(href)!).label,
                            marks: [{ type: "link", attrs: { href } }],
                        },
                        { type: "text", text: " " },
                    ])
                    .run();
            }}
        >
            <TriggerMenuContent aria-label={t("tags.label")} sideOffset={6} className="w-80">
                <TriggerMenuEmpty>
                    {({ loading, empty }) => empty && (loading ? t("tags.searching") : t("tags.none"))}
                </TriggerMenuEmpty>
                <TriggerMenuList>
                    {({ items }) =>
                        (items as TriggerMenuDataItem[]).map(({ value, label }) => {
                            const tag = found.current.get(value);
                            return (
                                tag && (
                                    <TriggerMenuItem key={value} value={value} label={label} className="h-12">
                                        <TagRow tag={tag} />
                                    </TriggerMenuItem>
                                )
                            );
                        })
                    }
                </TriggerMenuList>
            </TriggerMenuContent>
        </TriggerMenu>
    );
}

function TagRow({ tag }: { tag: Tag }) {
    const { t } = useTranslation();
    const [name, note] =
        tag.type === "person"
            ? [tag.name, tag.email]
            : tag.type === "project"
              ? [tag.name, tag.client]
              : tag.type === "knowledge"
                ? [tag.title, t(`tags.origins.${tag.origin}`)]
                : [tag.title, tag.project.name];
    return (
        <>
            <span className="flex w-8 shrink-0 justify-center">
                {tag.type === "person" ? (
                    <Avatar name={tag.name} email={tag.email} className="size-8 text-[11px]" />
                ) : tag.type === "project" ? (
                    <Icon name="folder" />
                ) : tag.type === "knowledge" ? (
                    <Icon name="book" />
                ) : (
                    <DocumentIcon kind={tag.kind} className="h-8 w-6.5" />
                )}
            </span>
            <span className="flex min-w-0 flex-col leading-4.5">
                <span className="truncate text-sm font-semibold text-ink">{name}</span>
                {note && <span className="truncate text-[13px] font-medium text-muted">{note}</span>}
            </span>
        </>
    );
}
