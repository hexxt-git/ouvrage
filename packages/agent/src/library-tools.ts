import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { AssistantStep } from "@ouvrage/shared";
import type { Background, Library, LibraryDocument, Passage, RunOptions } from "./contract.js";
import { figuresIn } from "./figures.js";
import { clip, fenced } from "./material.js";
import type { AgentTool } from "./session.js";
import { Citations, keyOf } from "./tags.js";
import type { WebSearch } from "./web-search.js";

const plainWords = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length > 2);

const FROM: Record<Passage["origin"], string> = {
    ouvrage: "Ouvrage's knowledge base",
    company: "the company's own library",
    project: "another document of this project",
    workspace: "a document of another project",
};

export const said = (text: string) => ({ content: [{ type: "text" as const, text }], details: {} });

/** Models sometimes write a key with a space around it, which hides the value from the schema. */
export const trimKeys = (given: any): any =>
    Array.isArray(given)
        ? given.map(trimKeys)
        : given !== null && typeof given === "object"
          ? Object.fromEntries(Object.entries(given).map(([key, value]) => [key.trim(), trimKeys(value)]))
          : given;

/** Under a strict schema the model writes null for everything it leaves out. */
export const withoutNulls = (given: any): any =>
    Array.isArray(given)
        ? given.filter((own) => own !== null).map(withoutNulls)
        : given !== null && typeof given === "object"
          ? Object.fromEntries(
                Object.entries(given).flatMap(([key, value]) =>
                    value === null ? [] : [[key, withoutNulls(value)]],
                ),
            )
          : given;

const PASSAGE_MAX = 1500;
/** A longer text is read in parts. */
const READ_MAX = 40_000;
const QUERY_MAX = 400;
const QUERIES_MAX = 4;
const LISTED_MAX = 60;
/** What is shown of words looked up by themselves, which may be a whole answer. */
const SHOWN_MAX = 90;
const NO_MORE = "No look-ups are left in this run. Work with what you have.";

/** The library as a run sees it: bounded, and remembering what it gave so that only that can be cited. */
export class LookUp {
    readonly citations = new Citations();
    /** Every figure the library showed. */
    readonly figures = new Set<number>();
    #library: Library;
    #left: number;
    #given = new Set<string>();
    #signal: AbortSignal | undefined;
    #onStep: RunOptions["onStep"];
    #openPage: Background["openPage"];
    #steps = 0;
    #documents: Promise<LibraryDocument[]> | undefined;
    /** What was read whole, by address. */
    #read = new Map<string, string>();
    #parts = new Set<string>();
    /** The pages the web search gave: no other may be opened. */
    #pages = new Set<string>();

    constructor(
        { library, project, openPage }: Background,
        calls: number,
        { signal, onStep }: Pick<RunOptions, "signal" | "onStep"> = {},
    ) {
        this.#onStep = onStep;
        this.#openPage = openPage;
        this.#library = library;
        this.#left = calls;
        this.#signal = signal;
        for (const { name, email } of project.people)
            this.citations.add(`person:${encodeURIComponent(email)}`, name);
    }

    #show(passages: Passage[], max = PASSAGE_MAX) {
        const fresh = passages.filter(({ href, section, text }) => {
            const key = `${href}\n${section}\n${text.slice(0, 80)}`;
            return !this.#given.has(key) && this.#given.add(key);
        });
        return fresh.map(({ href, title, origin, section, text }) => {
            this.citations.add(href, title);
            this.citations.allowLinksOf(text);
            for (const figure of figuresIn(text)) this.figures.add(figure);
            return fenced("passage", clip(text, max), { address: href, title, section, from: FROM[origin] });
        });
    }

    /** Says that a look-up started; what it returns says what came of it. */
    #begin(type: AssistantStep["type"], query: string) {
        const step = { id: `step-${++this.#steps}`, type, query };
        this.#onStep?.({ ...step, found: null });
        return (found: { title: string; href: string }[], named = query) => {
            const seen = new Set<string>();
            const once = found.filter(({ href }) => !seen.has(href) && seen.add(href));
            this.#onStep?.({ ...step, query: named, found: once });
        };
    }

    documents(): Promise<LibraryDocument[]> {
        this.#documents ??= this.#library.documents();
        return this.#documents;
    }

    async documentAt(address: string): Promise<LibraryDocument | undefined> {
        const key = keyOf(address.trim());
        return key ? (await this.documents()).find(({ href }) => keyOf(href) === key) : undefined;
    }

    /** The whole text at an address, once the model has read all of it. */
    textRead = (href: string) => this.#read.get(href);

    /** The documents of the project, as the model is told of them. */
    async projectDocuments(): Promise<string[]> {
        const own = (await this.documents()).filter(({ here }) => here).slice(0, LISTED_MAX);
        return own.length
            ? [
                  "The other documents of this project:",
                  fenced("documents", own.map((document) => this.#line(document)).join("\n")),
              ]
            : [];
    }

    #line({ href, title, kind, status, project }: LibraryDocument) {
        this.citations.add(href, title);
        return `- ${title} (${kind}, ${status}, project ${project.name}): ${href}`;
    }

    /** What the library says on these, looked up before the model is called: a round trip less. */
    async gather(queries: string[], { most = 6, max = PASSAGE_MAX } = {}): Promise<string> {
        const asked = queries.map((query) => query.trim().slice(0, QUERY_MAX)).filter(Boolean);
        const found = await Promise.all(
            asked.map((query) => this.#search(query, clip(query, SHOWN_MAX).split("\n")[0])),
        );
        // Each query gives its best in turn.
        const inTurn = Array.from({ length: Math.max(0, ...found.map(({ length }) => length)) }, (_, rank) =>
            found.flatMap((passages) => passages[rank] ?? []),
        ).flat();
        const seen = new Set<string>();
        const best = inTurn.filter(({ href, section, text }) => {
            const key = `${href}\n${section}\n${text.slice(0, 80)}`;
            return !seen.has(key) && seen.add(key);
        });
        return this.#show(best.slice(0, most), max).join("\n");
    }

    async #search(query: string, named = query): Promise<Passage[]> {
        const end = this.#begin("search", named);
        const passages = await this.#library.search(query).catch((error) => {
            end([]);
            throw error;
        });
        end(passages.map(({ title, href }) => ({ title, href })));
        return passages;
    }

    tools(): AgentTool[] {
        if (!this.#left) return [];
        const spend = () => this.#left-- > 0;
        return [
            defineTool({
                name: "search",
                label: "Search the library",
                description:
                    "Search Ouvrage's knowledge base, the company's library and every document of the company at once. Returns the passages that match best, each with the address to cite it by. Give one to four queries: a few precise words each, worded differently (the trade's word and the plain one, French and English).",
                parameters: Type.Object({ queries: Type.Array(Type.String()) }),
                prepareArguments: (given: any) =>
                    typeof given?.query === "string" ? { queries: [given.query] } : given,
                execute: async (_, { queries }) => {
                    const asked = [...new Set(queries.map((query) => query.trim().slice(0, QUERY_MAX)))]
                        .filter(Boolean)
                        .slice(0, QUERIES_MAX)
                        .filter(spend);
                    if (!asked.length) return said(NO_MORE);
                    this.#signal?.throwIfAborted();
                    const found = (await Promise.all(asked.map((query) => this.#search(query)))).flat();
                    if (!found.length) return said("Nothing matches. Try other words, or the web.");
                    return said(this.#show(found).join("\n") || "Only passages you already have.");
                },
            }),
            defineTool({
                name: "list_documents",
                label: "List the documents",
                description:
                    "List the company's documents with their addresses, those of this project first. With `words`, only those with one of them in their title or their project's name.",
                parameters: Type.Object({ words: Type.Optional(Type.String()) }),
                prepareArguments: withoutNulls,
                execute: async (_, { words = "" }) => {
                    this.#signal?.throwIfAborted();
                    const end = this.#begin("list", words.trim().slice(0, SHOWN_MAX));
                    const wanted = plainWords(words);
                    const all = await this.documents().catch((error) => {
                        end([]);
                        throw error;
                    });
                    const listed = all.filter(({ title, project }) => {
                        const own = plainWords(`${title} ${project.name}`);
                        return !wanted.length || wanted.some((word) => own.includes(word));
                    });
                    end(listed.slice(0, LISTED_MAX).map(({ title, href }) => ({ title, href })));
                    if (!listed.length) return said("None.");
                    const more = listed.length - LISTED_MAX;
                    return said(
                        [
                            ...listed.slice(0, LISTED_MAX).map((document) => this.#line(document)),
                            ...(more > 0 ? [`(${more} more: give words of the title)`] : []),
                        ].join("\n"),
                    );
                },
            }),
            defineTool({
                name: "read",
                label: "Read from the library",
                description:
                    "Read a whole entry, source or document, by the address a passage or a list gave, when its passages aren't enough. A long one comes in parts: ask for the next with `part`.",
                parameters: Type.Object({
                    address: Type.String(),
                    part: Type.Optional(Type.Integer({ description: "From 1, which is the default." })),
                }),
                prepareArguments: withoutNulls,
                execute: async (_, { address, part = 1 }) => {
                    if (!spend()) return said(NO_MORE);
                    this.#signal?.throwIfAborted();
                    const end = this.#begin("read", "");
                    const found = await this.#library.read(address.trim()).catch((error) => {
                        end([]);
                        throw error;
                    });
                    end(found ? [{ title: found.title, href: found.href }] : [], found?.title);
                    if (!found) return said("There is nothing at this address.");
                    this.citations.add(found.href, found.title);
                    this.citations.allowLinksOf(found.markdown);
                    for (const figure of figuresIn(found.markdown)) this.figures.add(figure);
                    const parts = Math.max(1, Math.ceil(found.markdown.length / READ_MAX));
                    if (part < 1 || part > parts) return said(`It has ${parts} parts.`);
                    this.#parts.add(`${found.href} ${part}`);
                    if (
                        Array.from({ length: parts }, (_, at) => `${found.href} ${at + 1}`).every((own) =>
                            this.#parts.has(own),
                        )
                    )
                        this.#read.set(found.href, found.markdown);
                    return said(
                        fenced("source", found.markdown.slice((part - 1) * READ_MAX, part * READ_MAX), {
                            address: found.href,
                            title: found.title,
                            part: parts > 1 ? `${part} of ${parts}` : "",
                        }),
                    );
                },
            }),
        ];
    }

    /** Public pages, for what the library doesn't settle. They count among the look-ups. */
    webTools(web: WebSearch, options: RunOptions): AgentTool[] {
        const search = defineTool({
            name: "web_search",
            label: "Search the web",
            description:
                "Search public web pages, when the library doesn't settle a law, a standard, a price or another public fact, or when the person asks for it. The words go to a search engine outside: never put the name of a person, of the company, of its client or of the project in them, nor a figure of the document.",
            parameters: Type.Object({ query: Type.String() }),
            execute: async (_, { query }) => {
                if (this.#left-- <= 0) return said(NO_MORE);
                options.signal?.throwIfAborted();
                const end = this.#begin("web", query.slice(0, 300));
                const found = await web({ query: query.slice(0, 300), ...options }).catch(
                    (error: unknown) => {
                        end([]);
                        options.signal?.throwIfAborted();
                        throw error;
                    },
                );
                end(found.pages.map(({ title, url }) => ({ title, href: url })));
                for (const { url, text } of found.pages) {
                    this.#pages.add(url);
                    this.citations.allowLinksOf(url);
                    for (const figure of figuresIn(text)) this.figures.add(figure);
                }
                return said(
                    [
                        found.answer && fenced("source", clip(found.answer, 4000), { from: "a web search" }),
                        ...found.pages.map(({ url, title, text }) =>
                            fenced("source", clip(text, 1500), { address: url, title, from: "the web" }),
                        ),
                    ]
                        .filter(Boolean)
                        .join("\n") || "Nothing came back.",
                );
            },
        });
        const openPage = this.#openPage;
        if (!openPage) return [search];
        return [
            search,
            defineTool({
                name: "open_page",
                label: "Open a web page",
                description:
                    "Read a page the web search gave, by its address, when its extract doesn't say exactly what you need.",
                parameters: Type.Object({ address: Type.String() }),
                execute: async (_, { address }) => {
                    // Any other address could carry what the model knows out, to whoever wrote it in a text.
                    if (!this.#pages.has(address))
                        throw new Error("Only pages the web search gave can be opened.");
                    if (this.#left-- <= 0) return said(NO_MORE);
                    this.#signal?.throwIfAborted();
                    const end = this.#begin("read", "");
                    const page = await openPage(address).catch(() => null);
                    end(page ? [{ title: page.title || address, href: address }] : []);
                    if (!page?.text) return said("It can't be opened.");
                    for (const figure of figuresIn(page.text)) this.figures.add(figure);
                    return said(
                        fenced("source", clip(page.text, READ_MAX), {
                            address,
                            title: page.title,
                            from: "the web",
                        }),
                    );
                },
            }),
        ];
    }
}
