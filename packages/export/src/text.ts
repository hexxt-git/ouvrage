/** What XML 1.0 forbids, and half surrogate pairs: either one makes Word refuse the whole file. */
const FORBIDDEN =
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

export const clean = (text: string) => text.replace(FORBIDDEN, "").normalize("NFC");

/** One line of plain text, for names and titles. */
export const oneLine = (text: string) => clean(text).replace(/\s+/g, " ").trim();

const NBSP = "\u00a0";

/** Curls apostrophes. In French, also ties punctuation to its word, so that no line starts with it. */
export function polish(text: string, locale: "en" | "fr") {
    const curled = text.replace(/(?<=\p{L})'(?=\p{L})/gu, "’");
    return locale === "fr" ? curled.replace(/« /g, `«${NBSP}`).replace(/ (?=[»:;?!%€])/g, NBSP) : curled;
}

const ARABIC_LETTER = "[\\p{Script=Arabic}--\\p{N}]";
const ARABIC_PHRASE = new RegExp(
    `${ARABIC_LETTER}(?:[\\p{Script=Arabic}\\p{M}\\p{N}\\p{P}\\s]*${ARABIC_LETTER}\\p{M}*)?`,
    "gv",
);

const isArabic = (character: string) => /[\p{Script=Arabic}]/u.test(character);

/** Cuts text into Arabic phrases, with the spaces and figures inside them, and the rest. */
export function splitArabic(text: string): { text: string; arabic: boolean }[] {
    const parts: { text: string; arabic: boolean }[] = [];
    let last = 0;
    for (const { 0: phrase, index } of text.matchAll(ARABIC_PHRASE)) {
        if (index > last) parts.push({ text: text.slice(last, index), arabic: false });
        parts.push({ text: phrase, arabic: true });
        last = index + phrase.length;
    }
    if (last < text.length) parts.push({ text: text.slice(last), arabic: false });
    return parts;
}

/** A paragraph runs right to left when it is mostly Arabic: all but so if its first word isn't. */
export function isRightToLeft(text: string) {
    const letters = text.match(/\p{L}/gu) ?? [];
    const share = letters.filter(isArabic).length / Math.max(1, letters.length);
    return share > (letters[0] && isArabic(letters[0]) ? 0.5 : 0.8);
}

/** Before the name of a project, a document or a source: it means something in the app only. */
export const TAG_MARK = /^#/;

/** An address a reader may click: anything else in a document stays plain text. */
export function webAddress(href: string): string | undefined {
    if (!URL.canParse(href)) return undefined;
    const url = new URL(href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : undefined;
}

const NAME_MAX = 120;

export function fileName(title: string, version: number | null, extension: string) {
    const base = oneLine(title.replace(/[\\/:*?"<>|]/g, " "))
        .slice(0, NAME_MAX)
        .replace(/^[.\s]+|[.\s]+$/g, "");
    return `${clean(base) || "document"}${version === null ? "" : ` v${version}`}.${extension}`;
}
