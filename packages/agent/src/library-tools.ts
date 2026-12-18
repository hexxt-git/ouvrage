import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { Background, Library, Passage } from "./contract.js";
import { figuresIn } from "./figures.js";
import { clip, fenced } from "./material.js";
import type { AgentTool } from "./session.js";
import { Citations } from "./tags.js";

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
const READ_MAX = 14_000;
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

    constructor({ library, project }: Background, calls: number, signal?: AbortSignal) {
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

    /** What the library says on these, looked up before the model is called: a round trip less. */
    async gather(queries: string[], { most = 6, max = PASSAGE_MAX } = {}): Promise<string> {
        const asked = queries.map((query) => query.trim().slice(0, 400)).filter(Boolean);
        const found = await Promise.all(asked.map((query) => this.#library.search(query)));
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

    tools(): AgentTool[] {
        if (!this.#left) return [];
        const spend = () => this.#left-- > 0;
        return [
            defineTool({
                name: "search",
                label: "Search the library",
                description:
                    "Search Ouvrage's knowledge base, the company's library and the other documents. Returns the passages that match best, each with the address to cite it by. Use a few precise words, in the language of the document.",
                parameters: Type.Object({ query: Type.String() }),
                execute: async (_, { query }) => {
                    if (!spend()) return said(NO_MORE);
                    this.#signal?.throwIfAborted();
                    const passages = await this.#library.search(query.slice(0, 400));
                    if (!passages.length) return said("Nothing matches.");
                    return said(this.#show(passages).join("\n") || "Only passages you already have.");
                },
            }),
            defineTool({
                name: "read",
                label: "Read from the library",
                description:
                    "Read a whole entry, source or document, by the address a passage gave. Only when its passages aren't enough.",
                parameters: Type.Object({ address: Type.String() }),
                execute: async (_, { address }) => {
                    if (!spend()) return said(NO_MORE);
                    this.#signal?.throwIfAborted();
                    const found = await this.#library.read(address.trim());
                    if (!found) return said("There is nothing at this address.");
                    this.citations.add(found.href, found.title);
                    this.citations.allowLinksOf(found.markdown);
                    for (const figure of figuresIn(found.markdown)) this.figures.add(figure);
                    return said(
                        fenced("source", clip(found.markdown, READ_MAX), {
                            address: found.href,
                            title: found.title,
                        }),
                    );
                },
            }),
        ];
    }
}
