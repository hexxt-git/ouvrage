export type DiffPart = { type: "same" | "removed" | "added"; text: string };

/** Words keep their apostrophes and hyphens, figures their separators; spaces and marks stand alone. */
const TOKEN = /\p{L}[\p{L}\p{N}]*(?:['’-][\p{L}\p{N}]+)*|\p{N}+(?:[.,/:]\p{N}+)*|\s+|[^\s\p{L}\p{N}]/gu;
const WORD = /[\p{L}\p{N}]/u;
/** Past this many comparisons (two texts of 2,000 words) the passage reads as replaced whole. */
const MAX_CELLS = 16_000_000;
/** Below this share of words in common, marking each word is noise. */
const RELATED = 0.25;
/** Fewer words than this left alone between two changes join them. */
const ISLAND = 2;

export const tokensOf = (text: string) => text.match(TOKEN) ?? [];
const wordsOf = (text: string) => tokensOf(text).filter((token) => WORD.test(token));

/** The pairs of equal items in a longest common subsequence, in order. */
export function commonPairs<T>(a: T[], b: T[], equal: (a: T, b: T) => boolean): [number, number][] {
    let start = 0;
    while (start < a.length && start < b.length && equal(a[start]!, b[start]!)) start++;
    let end = 0;
    while (
        end < a.length - start &&
        end < b.length - start &&
        equal(a[a.length - 1 - end]!, b[b.length - 1 - end]!)
    )
        end++;
    const rows = a.length - start - end;
    const columns = b.length - start - end;
    const pairs: [number, number][] = Array.from({ length: start }, (_, index) => [index, index]);
    if (rows * columns <= MAX_CELLS) {
        const width = columns + 1;
        const lengths = new Uint32Array((rows + 1) * width);
        for (let i = rows - 1; i >= 0; i--)
            for (let j = columns - 1; j >= 0; j--)
                lengths[i * width + j] = equal(a[start + i]!, b[start + j]!)
                    ? lengths[(i + 1) * width + j + 1]! + 1
                    : Math.max(lengths[(i + 1) * width + j]!, lengths[i * width + j + 1]!);
        for (let i = 0, j = 0; i < rows && j < columns;) {
            if (equal(a[start + i]!, b[start + j]!)) pairs.push([start + i++, start + j++]);
            else if (lengths[(i + 1) * width + j]! >= lengths[i * width + j + 1]!) i++;
            else j++;
        }
    }
    for (let k = end; k > 0; k--) pairs.push([a.length - k, b.length - k]);
    return pairs;
}

/** How much two texts share, from 0 to 1, by their words. */
export function similarity(before: string, after: string) {
    const a = wordsOf(before);
    const b = wordsOf(after);
    if (!a.length && !b.length) return before === after ? 1 : 0;
    return (2 * commonPairs(a, b, (x, y) => x === y).length) / (a.length + b.length);
}

type Run = { removed: string; added: string; same: string };

/**
 * What changed between two versions of a passage, word by word. Within a change the removed words come
 * first. Joining the `same` and `removed` parts gives `before`; the `same` and `added` ones, `after`.
 */
export function diffWords(before: string, after: string): DiffPart[] {
    if (before === after) return before ? [{ type: "same", text: before }] : [];
    const whole: DiffPart[] = [
        { type: "removed" as const, text: before },
        { type: "added" as const, text: after },
    ].filter(({ text }) => text);
    if (!before || !after || similarity(before, after) < RELATED) return whole;

    const a = tokensOf(before);
    const b = tokensOf(after);
    const runs: Run[] = [];
    let i = 0;
    let j = 0;
    for (const [nextA, nextB] of [
        ...commonPairs(a, b, (x, y) => x === y),
        [a.length, b.length] as [number, number],
    ]) {
        const last = runs.at(-1);
        const same = a[nextA] ?? "";
        if (last && nextA === i && nextB === j) last.same += same;
        else
            runs.push({
                removed: a.slice(i, nextA).join(""),
                added: b.slice(j, nextB).join(""),
                same,
            });
        i = nextA + 1;
        j = nextB + 1;
    }

    const joined: Run[] = [];
    for (const run of runs) {
        const last = joined.at(-1);
        const changesBoth = last && (last.removed || last.added) && (run.removed || run.added);
        if (changesBoth && wordsOf(last.same).length < ISLAND) {
            last.removed += last.same + run.removed;
            last.added += last.same + run.added;
            last.same = run.same;
        } else joined.push({ ...run });
    }
    for (const run of joined) {
        const space = /\s+$/.exec(run.removed)?.[0];
        if (!space || !run.added.endsWith(space)) continue;
        run.removed = run.removed.slice(0, -space.length);
        run.added = run.added.slice(0, -space.length);
        run.same = space + run.same;
    }
    return joined
        .flatMap(({ removed, added, same }): DiffPart[] => [
            { type: "removed", text: removed },
            { type: "added", text: added },
            { type: "same", text: same },
        ])
        .filter(({ text }) => text);
}

export type DiffRow<T> =
    | { type: "same"; before: T; after: T }
    | { type: "removed"; before: T }
    | { type: "added"; after: T }
    | { type: "changed"; before: T; after: T };

/** Rewritten lines at least this alike are shown as one change. */
const REWRITTEN = 0.4;

/**
 * What changed between two lists of lines. A removed line and an added one that look alike make a
 * `changed` row, if `alike` allows the two to be compared at all.
 */
export function diffLines<T extends { text: string }>(
    before: T[],
    after: T[],
    alike: (a: T, b: T) => boolean,
): DiffRow<T>[] {
    const rows: DiffRow<T>[] = [];
    let i = 0;
    let j = 0;
    const gap = (endA: number, endB: number) => {
        while (i < endA || j < endB) {
            if (i < endA && j < endB) {
                const line = before[i]!;
                const match = after
                    .slice(j, endB)
                    .findIndex((item) => alike(line, item) && similarity(line.text, item.text) >= REWRITTEN);
                if (match >= 0) {
                    for (const end = j + match; j < end; j++) rows.push({ type: "added", after: after[j]! });
                    rows.push({ type: "changed", before: line, after: after[j++]! });
                    i++;
                    continue;
                }
            }
            if (i < endA) rows.push({ type: "removed", before: before[i++]! });
            else rows.push({ type: "added", after: after[j++]! });
        }
    };
    for (const [a, b] of commonPairs(before, after, (x, y) => x.text === y.text && alike(x, y))) {
        gap(a, b);
        rows.push({ type: "same", before: before[i++]!, after: after[j++]! });
    }
    gap(before.length, after.length);
    return rows;
}
