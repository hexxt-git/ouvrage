import { commonPairs, tokensOf } from "./diff";

/** Puts two changed copies of a list together; `clash` settles a stretch that both changed differently. */
function merge(
    base: string[],
    mine: string[],
    theirs: string[],
    clash: (base: string[], mine: string[], theirs: string[]) => string[],
): string[] {
    const equal = (a: string, b: string) => a === b;
    const inMine = new Map(commonPairs(base, mine, equal));
    const inTheirs = new Map(commonPairs(base, theirs, equal));
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((item, at) => item === b[at]);
    const merged: string[] = [];
    let [o, m, t] = [0, 0, 0];
    const settle = (toBase: number, toMine: number, toTheirs: number) => {
        const before = base.slice(o, toBase);
        const here = mine.slice(m, toMine);
        const there = theirs.slice(t, toTheirs);
        if (same(here, before) || same(here, there)) merged.push(...there);
        else if (same(there, before)) merged.push(...here);
        else merged.push(...clash(before, here, there));
    };
    base.forEach((item, at) => {
        const atMine = inMine.get(at);
        const atTheirs = inTheirs.get(at);
        if (atMine === undefined || atTheirs === undefined) return;
        settle(at, atMine, atTheirs);
        merged.push(item);
        [o, m, t] = [at + 1, atMine + 1, atTheirs + 1];
    });
    settle(base.length, mine.length, theirs.length);
    return merged;
}

/** Where both wrote in the same spot, both are kept: losing someone's words is worse than a word too many. */
function keepBoth(_: string[], mine: string[], theirs: string[]) {
    const [here, there] = [mine.join(""), theirs.join("")];
    if (here.startsWith(there)) return mine;
    if (there.startsWith(here)) return theirs;
    return [here, /\s$/.test(here) || /^\s/.test(there) ? "" : " ", there];
}

/** The text two people changed from the same `base`, with the changes of both: by line, then by word. */
export const mergeText = (base: string, mine: string, theirs: string) =>
    merge(base.split("\n"), mine.split("\n"), theirs.split("\n"), (...lines) => {
        const [before, here, there] = lines.map((part) => tokensOf(part.join("\n")));
        return merge(before!, here!, there!, keepBoth).join("").split("\n");
    }).join("\n");
