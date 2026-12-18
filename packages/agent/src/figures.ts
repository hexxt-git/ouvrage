const WORDS: Record<string, number> = {
    quatre: 4,
    cinq: 5,
    six: 6,
    sept: 7,
    huit: 8,
    neuf: 9,
    dix: 10,
    douze: 12,
    quinze: 15,
    vingt: 20,
    trente: 30,
    quarante: 40,
    cinquante: 50,
    soixante: 60,
    cent: 100,
    four: 4,
    five: 5,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    twelve: 12,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    hundred: 100,
};
/** "neuf" is also "new", and a word only counts as a figure before what it measures. */
const MEASURE =
    "jours?|mois|ans?|années?|semaines?|heures?|minutes?|days?|months?|years?|weeks?|hours?|%|pour cent|percent";
const SPELLED = new RegExp(
    `(?<!\\p{L})(${Object.keys(WORDS).join("|")})(?=\\s+(?:${MEASURE})(?!\\p{L}))`,
    "giu",
);
const DIGITS = /\d{1,3}(?:[ \u00a0\u202f,]\d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g;

const valueOf = (text: string) => {
    const grouped = /^\d{1,3}(?:[ \u00a0\u202f,]\d{3})+/.test(text);
    const bare = text.replace(/[ \u00a0\u202f]/g, "");
    return Number(grouped ? bare.replace(/,(?=\d{3})/g, "") : bare.replace(",", "."));
};

/** Numbers of articles, annexes and requirements, and what stands in links, aren't facts. */
const withoutLabels = (text: string) =>
    text
        .replace(/\[(?:\\.|[^\]\\])*\]\([^)]*\)/g, " ")
        .replace(
            /\b(?:EX|REQ|BR|FR|NFR|US|R|M|Annexe|Annex|Article|Lot|Phase|Section)[-\s.]*\d+(?:\.\d+)*/gi,
            " ",
        )
        .replace(/^\s*(?:#+\s*)?\d+[.)]\s/gm, " ");

export function figuresIn(text: string): number[] {
    const bare = withoutLabels(text);
    return [
        ...[...bare.matchAll(DIGITS)].map(([digits]) => valueOf(digits)),
        ...[...bare.matchAll(SPELLED)].map(([, word]) => WORDS[word!.toLowerCase()]!),
    ];
}

/** The figures a paragraph or a table can have worked out from those it shows. */
function worksOut(figures: number[], wanted: number): boolean {
    const others = [...figures];
    others.splice(others.indexOf(wanted), 1);
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    return near(
        others.reduce((sum, own) => sum + own, 0),
        wanted,
    );
}

/** Paragraphs whose figures nobody gave. What the library says counts only where it is cited. */
export function unfounded(
    markdown: string,
    given: Set<number>,
    library: Set<number>,
): { passage: string; figures: number[] }[] {
    return markdown.split(/\n{2,}/).flatMap((passage) => {
        const cited = /\]\((?:knowledge|document):/.test(passage);
        const all = figuresIn(passage);
        const figures = all.filter(
            (own) =>
                own > 3 &&
                own !== 100 &&
                !given.has(own) &&
                !(cited && library.has(own)) &&
                !worksOut(all, own),
        );
        return figures.length ? [{ passage, figures: [...new Set(figures)] }] : [];
    });
}
