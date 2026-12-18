/** Something to search in, whatever it comes from. */
export type Text = { href: string; title: string; markdown: string; keywords?: string[] };

export type Match<T extends Text> = { of: T; section: string; text: string; score: number };

/** Words that say nothing about a subject, and those questions are made of. */
const STOP = new Set(
    (
        "a about an and any are as at be by can do does each for from has have how i if in is it its long many much must my need of on or other our should than that the there this to was we were what when where which who why will with you your " +
        "au aux avec c ce ces cette combien comment d dans de des doit du elle en est et etre faire faut il ils j je l la le les leur lui m mais n ne nos notre nous on ont ou par pas peut pour qu quand que quel quelle quelles quels qui quoi s sa se ses si son sont sur t un une vers vos votre vous y"
    ).split(" "),
);

const ENDINGS = /(ements?|ments?|ations?|ions?|ateurs?|ings?|eurs?|ers?|ed|es|s|x|e|y)$/;
const STEM_MIN = 4;

/**
 * Cuts the endings that tell one form of a word from another, in both languages. What is left is no word; it only
 * has to be the same for "héberger", "hébergement" and "hébergé".
 */
function stem(word: string): string {
    if (/\d/.test(word)) return word;
    if (word.length <= STEM_MIN) return word.replace(/s$/, "");
    const even = word
        .replace(/eaux$/, "eau")
        .replace(/(aux|ails?)$/, "al")
        .replace(/ies?$/, "y");
    const cut = even.replace(ENDINGS, "");
    return cut.length < STEM_MIN || cut === word ? even : stem(cut);
}

const rawWordsOf = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word && !STOP.has(word));

/** A long text repeats its words. */
const stems = new Map<string, string>();
const STEMS_MAX = 50_000;
function stemmed(word: string) {
    let known = stems.get(word);
    if (known === undefined) {
        known = stem(word);
        if (stems.size >= STEMS_MAX) stems.clear();
        stems.set(word, known);
    }
    return known;
}

export const wordsOf = (text: string) => rawWordsOf(text).map(stemmed).filter(Boolean);

/** Other words for the same thing, in either language: a question in English finds a file in French. */
const ALIKE = [
    "late delay overdue retard",
    "tender bid offre soumission",
    "bidder tenderer soumissionnaire candidat",
    "guarantee warranty bond garantie caution",
    "contract contrat marche",
    "company firm societe entreprise",
    "termination terminate ending resiliation",
    "deadline delai",
    "payment paiement reglement",
    "price prix",
    "supplier vendor fournisseur",
    "penalty penalite",
    "acceptance reception recette",
    "hosting hebergement",
    "security securite",
    "requirement exigence",
    "change modification changement",
    "building batiment construction",
    "tax impot taxe",
    "employee staff salarie personnel",
    "insurance assurance",
    "waste dechet",
    "need besoin",
    "holiday ferie",
].map((group) => group.split(" ").map(stemmed));
const alike = new Map<string, string[]>();
for (const group of ALIKE) for (const word of group) alike.set(word, [...(alike.get(word) ?? []), ...group]);
const ALIKE_WEIGHT = 0.5;

const SECTION_MAX = 1800;

/** A text by its headings, long parts cut at paragraphs. */
export function sectionsOf(markdown: string): { section: string; text: string }[] {
    const parts: { section: string; text: string }[] = [];
    let section = "";
    let lines: string[] = [];
    const close = () => {
        let text = "";
        for (const paragraph of lines.join("\n").split(/\n{2,}/)) {
            if (text && text.length + paragraph.length > SECTION_MAX) {
                parts.push({ section, text });
                text = "";
            }
            text += (text && "\n\n") + paragraph.trim();
        }
        if (text.trim()) parts.push({ section, text: text.trim() });
        lines = [];
    };
    for (const line of markdown.split("\n")) {
        const heading = /^#{1,6}\s+(.*)$/.exec(line)?.[1];
        if (heading === undefined) lines.push(line);
        else {
            close();
            section = heading.trim();
        }
    }
    close();
    return parts;
}

type Indexed<T extends Text> = {
    parts: { of: T; section: string; text: string; length: number }[];
    /** For each word, the parts it is in, each followed by how much it counts there. */
    places: Map<string, number[]>;
    average: number;
};

/** Words of the title and the headings say more about a part than those in it. */
const TITLE_WEIGHT = 4;
const HEADING_WEIGHT = 3;

export function index<T extends Text>(texts: T[]): Indexed<T> {
    const places = new Map<string, number[]>();
    const parts: Indexed<T>["parts"] = [];
    let total = 0;
    for (const of of texts) {
        const named = wordsOf(`${of.title} ${(of.keywords ?? []).join(" ")}`);
        for (const { section, text } of sectionsOf(of.markdown)) {
            const counts = new Map<string, number>();
            const add = (words: string[], weight: number) => {
                for (const word of words) counts.set(word, (counts.get(word) ?? 0) + weight);
            };
            const own = wordsOf(text);
            add(own, 1);
            add(named, TITLE_WEIGHT);
            add(wordsOf(section), HEADING_WEIGHT);
            for (const [word, count] of counts) {
                const known = places.get(word);
                if (known) known.push(parts.length, count);
                else places.set(word, [parts.length, count]);
            }
            parts.push({ of, section, text, length: own.length + 1 });
            total += own.length + 1;
        }
    }
    return { parts, places, average: total / (parts.length || 1) };
}

export type SearchOptions = {
    limit?: number;
    perText?: number;
    /** Someone is still typing: the last word may only have begun. */
    typing?: boolean;
};

const BEGUN_MIN = 2;

/** The parts that answer a query best (BM25), at most `perText` of one text. */
export function search<T extends Text>(
    { parts, places, average }: Indexed<T>,
    query: string,
    { limit = 8, perText = 2, typing = false }: SearchOptions = {},
): Match<T>[] {
    const asked = new Map([...new Set(wordsOf(query))].map((word) => [word, [word]]));
    const begun = typing && !/\s$/.test(query) ? rawWordsOf(query).at(-1) : undefined;
    if (begun && begun.length >= BEGUN_MIN) {
        const start = stemmed(begun);
        asked.set(
            start,
            [...places.keys()].filter((word) => word.startsWith(start)),
        );
    }
    const scores = new Float64Array(parts.length);
    const found = new Uint8Array(parts.length);
    for (const [word, forms] of asked) {
        const best = new Map<number, number>();
        for (const form of new Set([...forms, ...(alike.get(word) ?? [])])) {
            const weight = forms.includes(form) ? 1 : ALIKE_WEIGHT;
            const at = places.get(form) ?? [];
            const spread = at.length / 2;
            const rarity = Math.log(1 + (parts.length - spread + 0.5) / (spread + 0.5));
            for (let i = 0; i < at.length; i += 2) {
                const part = at[i]!;
                const count = at[i + 1]!;
                const score =
                    (weight * rarity * count * 2.2) /
                    (count + 1.2 * (0.25 + (0.75 * parts[part]!.length) / average));
                if (score > (best.get(part) ?? 0)) best.set(part, score);
            }
        }
        for (const [part, score] of best) {
            scores[part]! += score;
            found[part]!++;
        }
    }
    const taken = new Map<T, number>();
    return parts
        .map(({ of, section, text }, part) => ({
            of,
            section,
            text,
            score: scores[part]! * (found[part]! / (asked.size || 1)),
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .filter(({ of }) => {
            const count = taken.get(of) ?? 0;
            taken.set(of, count + 1);
            return count < perText;
        })
        .slice(0, limit);
}

const EXCERPT_MAX = 220;

/** What Markdown says, without its signs. */
const plain = (markdown: string) =>
    markdown
        .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, " ")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^\s*(?:[-*+>]|\d+[.)]|#{1,6})\s+/gm, "")
        .replace(/[*_`|]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** A line or two of a match, from just before the first word that was asked for. */
export function excerptOf(markdown: string, query: string): string {
    const text = plain(markdown);
    if (text.length <= EXCERPT_MAX) return text;
    const asked = wordsOf(query);
    const words = [...text.matchAll(/[\p{L}\p{N}]+/gu)];
    const hit = words.findIndex(([word]) =>
        wordsOf(word).some((own) => asked.some((other) => own.startsWith(other))),
    );
    const starts = words.map(({ index }) => index).filter((at) => at <= text.length - EXCERPT_MAX);
    const start = starts[Math.min(Math.max(0, hit - 6), starts.length - 1)] ?? 0;
    const end = start + EXCERPT_MAX;
    const cut = end >= text.length ? text.slice(start) : text.slice(start, end).replace(/\s+\S*$/, "…");
    return (start > 0 ? "…" : "") + cut;
}
