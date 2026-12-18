import { readFileSync } from "node:fs";
import { PRESETS, type PresetId } from "@ouvrage/shared";
import type { Content, Level } from "./content.js";

type Face = "regular" | "bold" | "italic" | "boldItalic";
export type Numbering = (typeof PRESETS)[PresetId]["numbering"];

export type Typeface = {
    /** The family's name, as Word knows it. */
    name: string;
    files: Record<Face, string>;
    arabic: { regular: string; bold: string };
    /** A font for Arabic that every Word has. */
    wordArabic: string;
    /** Size of the body text, in points. */
    size: number;
};

const faces = (family: string): Record<Face, string> => ({
    regular: `${family}-Regular.ttf`,
    bold: `${family}-Bold.ttf`,
    italic: `${family}-Italic.ttf`,
    boldItalic: `${family}-BoldItalic.ttf`,
});

const TYPEFACES: Record<"serif" | "sans", Typeface> = {
    serif: {
        name: "Source Serif 4",
        files: faces("SourceSerif4"),
        arabic: { regular: "ScheherazadeNew-Regular.ttf", bold: "ScheherazadeNew-Bold.ttf" },
        wordArabic: "Times New Roman",
        size: 10.5,
    },
    sans: {
        name: "Instrument Sans",
        files: faces("InstrumentSans"),
        arabic: { regular: "Vazirmatn-Regular.ttf", bold: "Vazirmatn-Bold.ttf" },
        wordArabic: "Arial",
        size: 10,
    },
};

export const CODE_FONT = "SourceCodePro-Regular.ttf";
/** Arrows, mathematics, ticks, Greek, Cyrillic and Tifinagh: what the typefaces above lack. */
export const FALLBACK_FONT = "DejaVuSans.ttf";

const read = new Map<string, Buffer>();

export function fontFile(name: string): Buffer {
    const known = read.get(name);
    if (known) return known;
    const bytes = readFileSync(new URL(`./fonts/${name}`, import.meta.url));
    read.set(name, bytes);
    return bytes;
}

export const COLORS = {
    ink: "#150f1d",
    soft: "#4a5359",
    muted: "#6b6974",
    line: "#d3d9e0",
    strong: "#9aa4b0",
    band: "#f2f4f7",
    draft: "#704014",
    draftSoft: "#faefd4",
    link: "#2f4d8a",
} as const;

export type Look = { typeface: Typeface; accent: string; numbering: Numbering };

export function lookOf(preset: PresetId | null): Look {
    const { font, accent, numbering } = preset
        ? PRESETS[preset]
        : ({ font: "sans", accent: "#42474c", numbering: "none" } as const);
    return { typeface: TYPEFACES[font], accent, numbering };
}

/** How headings are numbered, level by level; `%1` is the level's number, as Word writes it. */
export const HEADING_NUMBERS: Record<Exclude<Numbering, "none">, Record<Level, string>> = {
    legal: { 1: "Article %1 —", 2: "%1.%2", 3: "%1.%2.%3", 4: "%1.%2.%3.%4" },
    decimal: { 1: "%1.", 2: "%1.%2", 3: "%1.%2.%3", 4: "%1.%2.%3.%4" },
};

/** The number in front of each heading, counted as Word counts them. */
export function headingLabels(levels: Level[], numbers: Record<Level, string> | null): string[] {
    const counts = [0, 0, 0, 0];
    return levels.map((level) => {
        counts[level - 1]!++;
        counts.fill(0, level);
        return numbers
            ? numbers[level].replace(/%(\d)/g, (_, at: string) => String(counts[Number(at) - 1]))
            : "";
    });
}

/** Null when the headings aren't to be numbered: the preset doesn't, or the writer already did. */
export const headingNumbers = ({ numbering }: Look, { numbered }: Content) =>
    numbering === "none" || numbered ? null : HEADING_NUMBERS[numbering];
