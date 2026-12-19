import { tagTarget } from "@ouvrage/shared";

/** The same thing however its address is encoded: models copy `a%2Fb` as `a/b`. */
export function keyOf(href: string): string | null {
    const exact = tagTarget(href);
    if (exact) return JSON.stringify(exact);
    const [, type, rest] = /^(knowledge|document):(.+)$/.exec(href) ?? [];
    const cut = rest?.indexOf("/") ?? -1;
    if (!type || cut < 1) return null;
    try {
        const second = encodeURIComponent(decodeURIComponent(rest!.slice(cut + 1)));
        const target = tagTarget(`${type}:${rest!.slice(0, cut)}/${second}`);
        return target && JSON.stringify(target);
    } catch {
        return null;
    }
}

const isTag = (href: string) => /^(?:person|project|knowledge|document):/.test(href);

/** A link, or an address of ours standing alone. */
const LINK =
    /\[((?:\\.|[^\[\]\\\n])*)\]\(\s*<?([^()\n<>"]+?)>?(?:\s+"[^"\n]*")?\s*\)|(?:person|project|knowledge|document):[\w@%+./~-]*[\w%/~-]/g;

const bare = (label: string) => label.replace(/^[#@]/, "").trim();
const label = (text: string) => text.replace(/[\[\]\\]/g, "\\$&");

const wordsIn = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

/** Whether a link's words are something else than the name of what it leads to. */
function isWording(text: string, known: { href: string; label: string }) {
    if (/^(?:person|project):/.test(known.href) || /^\s*[#@]/.test(text)) return false;
    const named = new Set(wordsIn(known.label));
    const words = wordsIn(text);
    return words.length > 1 && !words.some((word) => named.has(word));
}

/**
 * What a run may cite: the people and documents it was told of and what the library gave it. An address from
 * anywhere else is one the model made up, or one that material talked it into.
 */
export class Citations {
    #known = new Map<string, { href: string; label: string }>();

    add(href: string, name: string) {
        const key = keyOf(href);
        if (key)
            this.#known.set(key, { href, label: `${href.startsWith("person:") ? "@" : "#"}${label(name)}` });
    }

    /** Markdown whose tags all lead somewhere: an unknown address leaves its label as plain text. */
    settle(markdown: string): string {
        return markdown.replace(
            LINK,
            (link, text: string | undefined, address: string | undefined, at: number) => {
                // Images are settled by `Illustrations`.
                if (text !== undefined && markdown[at - 1] === "!") return link;
                const href = address ?? link;
                const key = keyOf(href);
                const known = key && this.#known.get(key);
                if (known) {
                    const tag = `[${known.label}](${known.href})`;
                    // Words of the sentence, such as a person's name, put on the file they come from.
                    return text && isWording(text, known) ? `${bare(text)} (${tag})` : tag;
                }
                if (text === undefined) return isTag(href) ? "" : link;
                return isTag(href) || !this.#links.has(href) ? bare(text) : link;
            },
        );
    }

    /** What people wrote themselves: its tags and links may be repeated. */
    allow(text: string) {
        for (const [, name, href] of text.matchAll(LINK)) if (name && href) this.add(href, bare(name));
        this.allowLinksOf(text);
    }

    #links = new Set<string>();
    /** Ordinary links in material may be repeated; others are made up. */
    allowLinksOf(material: string) {
        for (const [link] of material.matchAll(/https?:\/\/[^\s<>()"'\]]+/g)) this.#links.add(link);
    }

    /** The same over text that arrives in pieces: a tag is held back until it is whole. */
    stream(emit: (text: string) => void) {
        let held = "";
        const release = (end: number) => {
            if (end > 0) emit(this.settle(held.slice(0, end)));
            held = held.slice(end);
        };
        return {
            push(delta: string) {
                held += delta;
                let open = held.indexOf("[");
                /** Where the last whole link ends: it must not be cut at a space in its label. */
                let linked = 0;
                while (open !== -1) {
                    const whole = /^\[(?:\\.|[^\[\]\\\n])*\]\([^()\n]*\)/.exec(held.slice(open));
                    const started = /^\[(?:\\.|[^\[\]\\\n])*(?:\](?:\([^()\n]*)?)?$/.exec(held.slice(open));
                    if (!whole && started && held.length - open < 600) break;
                    if (whole) linked = open + whole[0].length;
                    open = held.indexOf("[", open + (whole?.[0].length ?? 1));
                }
                // An address may stand alone, so a word goes out once it is complete.
                const space = held.slice(linked, open === -1 ? held.length : open).search(/\s\S*$/);
                release(linked + space + 1);
            },
            end: () => release(held.length),
        };
    }
}
