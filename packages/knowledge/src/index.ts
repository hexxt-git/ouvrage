import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import {
    KNOWLEDGE_AREAS,
    tagLink,
    type KnowledgeArea,
    type KnowledgeEntry,
    type KnowledgeEntrySummary,
    type Locale,
} from "@ouvrage/shared";
import { index, search, type SearchOptions, type Text } from "./search.js";

export { excerptOf, index, search, sectionsOf, wordsOf, type Match, type Text } from "./search.js";

const ENTRIES = fileURLToPath(new URL("../entries/", import.meta.url));

function readEntry(area: KnowledgeArea, slug: string, locale: Locale): KnowledgeEntry {
    const file = readFileSync(join(ENTRIES, area, `${slug}.${locale}.md`), "utf8").replaceAll("\r\n", "\n");
    const [, front, markdown] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(file) ?? [];
    if (front === undefined) throw new Error(`${area}/${slug}.${locale}.md has no front matter`);
    const { title, summary, topics, kinds, checked, confidence, sources } = parse(front);
    return {
        id: `${area}/${slug}`,
        area,
        title,
        summary,
        topics: topics ?? [],
        kinds: kinds ?? [],
        checked: String(checked),
        confidence,
        sources: sources ?? [],
        markdown: markdown!.trim(),
    };
}

/** An entry missing in one language is left out of it. */
function load(locale: Locale): KnowledgeEntry[] {
    return KNOWLEDGE_AREAS.flatMap((area) => {
        const folder = join(ENTRIES, area);
        if (!existsSync(folder)) return [];
        return readdirSync(folder)
            .filter((name) => name.endsWith(`.${locale}.md`))
            .sort()
            .map((name) => readEntry(area, name.slice(0, -`.${locale}.md`.length), locale));
    });
}

type Book = {
    entries: KnowledgeEntry[];
    indexed: ReturnType<typeof index<Text & { entry: KnowledgeEntry }>>;
};
const books = new Map<Locale, Book>();

function book(locale: Locale): Book {
    const known = books.get(locale);
    if (known) return known;
    const entries = load(locale);
    const made = {
        entries,
        indexed: index(
            entries.map((entry) => ({
                href: entryHref(entry),
                title: entry.title,
                markdown: `${entry.summary}\n\n${entry.markdown}`,
                keywords: entry.topics,
                entry,
            })),
        ),
    };
    books.set(locale, made);
    return made;
}

/** The address an entry is tagged and cited by. */
export const entryHref = ({ id, title }: Pick<KnowledgeEntry, "id" | "title">) =>
    tagLink({ type: "knowledge", origin: "ouvrage", id, title }).href;

/** Every built-in entry, without its text. */
export const entries = (locale: Locale): KnowledgeEntrySummary[] =>
    book(locale).entries.map(({ id, area, title, summary }) => ({ id, area, title, summary }));

export const entry = (locale: Locale, id: string): KnowledgeEntry | null =>
    book(locale).entries.find((item) => item.id === id) ?? null;

/** The parts of the built-in entries that answer a query best. */
export const searchEntries = (locale: Locale, query: string, limit?: number, options?: SearchOptions) =>
    search(book(locale).indexed, query, { ...options, limit });
