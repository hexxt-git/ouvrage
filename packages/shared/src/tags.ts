import { z } from "zod";
import { LOCALES } from "./config.js";
import type { ProjectDocument } from "./documents.js";
import type { KnowledgeOrigin } from "./knowledge.js";
import type { Person, Project } from "./projects.js";

export const TAG_KINDS = ["people", "things"] as const;
/** `people` come after an @, `things` (projects, their documents, knowledge) after a #. */
export type TagKind = (typeof TAG_KINDS)[number];

export type Tag =
    | ({ type: "person" } & Person)
    | ({ type: "project" } & Pick<Project, "id" | "name" | "client">)
    /** An entry built into Ouvrage, or a source of the company. */
    | { type: "knowledge"; origin: KnowledgeOrigin; id: string; title: string }
    | ({ type: "document"; project: Pick<Project, "id" | "name"> } & Pick<
          ProjectDocument,
          "id" | "title" | "kind"
      >);

export const TAGS_SHOWN = 8;

export const searchTagsSchema = z.object({
    kind: z.enum(TAG_KINDS),
    query: z.string().trim().max(100),
    /** The project being worked in: its documents and people come first. */
    projectId: z.string().min(1).max(100).optional(),
    locale: z.enum(LOCALES),
});

/** A tag is a Markdown link with an address of its own, so text that holds one is still plain Markdown. */
export function tagLink(tag: Tag): { label: string; href: string } {
    switch (tag.type) {
        case "person":
            return { label: `@${tag.name}`, href: `person:${encodeURIComponent(tag.email)}` };
        case "project":
            return { label: `#${tag.name}`, href: `project:${encodeURIComponent(tag.id)}` };
        case "knowledge":
            return { label: `#${tag.title}`, href: `knowledge:${tag.origin}/${encodeURIComponent(tag.id)}` };
        case "document":
            return {
                label: `#${tag.title}`,
                href: `document:${encodeURIComponent(tag.project.id)}/${encodeURIComponent(tag.id)}`,
            };
    }
}

export type TagTarget =
    | { type: "person"; email: string }
    | { type: "project"; id: string }
    | { type: "knowledge"; origin: KnowledgeOrigin; id: string }
    | { type: "document"; projectId: string; id: string };

/** What a link's address tags; null for an ordinary link. */
export function tagTarget(href: string): TagTarget | null {
    const [, type, first, second] =
        /^(person|project|knowledge|document):([^/]+)(?:\/([^/]+))?$/.exec(href) ?? [];
    if (!type || !first) return null;
    try {
        const id = decodeURIComponent(first);
        if (type === "person") return { type, email: id };
        if (type === "project") return { type, id };
        if (type === "knowledge")
            return second && (first === "ouvrage" || first === "company")
                ? { type, origin: first, id: decodeURIComponent(second) }
                : null;
        return second ? { type: "document", projectId: id, id: decodeURIComponent(second) } : null;
    } catch {
        return null;
    }
}
