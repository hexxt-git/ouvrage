import type { TFunction } from "i18next";
import type { Answer, AnswerValues, InputOf, Question, QuestionInput, QuestionType } from "@ouvrage/shared";
import { monthName } from "./months";

/** The option a person writes themselves. */
export const OTHER = "other";

export type Words = { t: TFunction; locale: string };

export const numberIn = (locale: string, value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

type Rules<Type extends QuestionType> = {
    /** What the input shows before anyone touches it. */
    start: (input: InputOf<Type>) => AnswerValues[Type];
    ready: (value: AnswerValues[Type], input: InputOf<Type>) => boolean;
    /** The answer in plain words. */
    text: (value: AnswerValues[Type], input: InputOf<Type>, words: Words) => string;
};

const written: Rules<"text"> & Rules<"longText"> = {
    start: () => "",
    ready: (value) => value.trim() !== "",
    text: (value) => value.trim(),
};

const RULES: { [Type in QuestionType]: Rules<Type> } = {
    text: written,
    longText: written,
    choice: {
        start: () => ({ picked: [], other: "" }),
        ready: ({ picked, other }) => picked.length > 0 && (!picked.includes(OTHER) || other.trim() !== ""),
        text: (value, input) => pickedLabels(value, input).join(", "),
    },
    chips: {
        start: () => [],
        ready: (value) => value.length > 0,
        text: (value) => value.join(", "),
    },
    amount: {
        start: () => [],
        ready: (value, { range }) => value.length === (range ? 2 : 1),
        text: (value, { unit }, words) => `${amountText(value, words)} ${unit}`,
    },
    timeline: {
        start: () => [],
        ready: (value) => value.length > 0,
        text: (value, { milestones }, { locale }) =>
            milestones.map((name, index) => `${name} ${monthName(value[index]!, locale)}`).join(", "),
    },
    ranking: {
        start: ({ items }) => items,
        ready: () => true,
        text: (value) => value.map((item, index) => `${index + 1}. ${item}`).join(", "),
    },
    tradeoff: {
        start: () => ({}),
        ready: (value) => Object.keys(value).length > 0,
        text: (value, { axes }, words) =>
            leanings(value, axes, words)
                .map(({ side, degree }) => (degree ? `${side} (${degree})` : side))
                .join(", "),
    },
    quantities: {
        start: () => [],
        ready: (value) => value.some(({ count }) => count > 0),
        text: (value, _, { locale }) =>
            value
                .filter(({ count }) => count > 0)
                .map(({ name, count }) => `${numberIn(locale, count)} ${name}`)
                .join(", "),
    },
    matrix: {
        start: () => ({}),
        ready: (value) => Object.values(value).some((columns) => columns.length > 0),
        text: (value, input) =>
            dutiesByColumn(value, input)
                .map(({ column, rows }) => `${column}: ${rows.join(", ")}`)
                .join(". "),
    },
    shares: {
        start: ({ items, total, step }) => {
            const even = Math.floor(total / items.length / step) * step;
            return items.map((item, index) => ({
                item,
                share: index ? even : total - even * (items.length - 1),
            }));
        },
        ready: () => true,
        text: (value, { unit }) =>
            value.map(({ item, share }) => `${item} ${share}${unit === "%" ? "%" : ""}`).join(", "),
    },
    proposals: {
        start: ({ items }) => items.map(({ id, text }) => ({ id, text, verdict: "keep" })),
        ready: (value) => value.every(({ verdict, text }) => verdict !== "change" || text.trim() !== ""),
        text: (value) =>
            value
                .filter(({ verdict }) => verdict !== "drop")
                .map(({ text }) => text.trim())
                .join(" "),
    },
    files: {
        start: () => [],
        ready: (value) => value.length > 0,
        text: (value) => value.map(({ name }) => name).join(", "),
    },
};

const rulesOf = (input: QuestionInput) => RULES[input.type] as unknown as Rules<QuestionType>;

/** What a question opens with: the answer being corrected, else the agent's guess, else nothing. */
export const startingValue = ({ input, suggestion }: Question, answer: Answer | null): unknown =>
    answer?.value ?? suggestion?.value ?? rulesOf(input).start(input as never);

export const isReady = (input: QuestionInput, value: unknown) =>
    rulesOf(input).ready(value as never, input as never);

export function toAnswer(input: QuestionInput, value: unknown, words: Words): Answer {
    return {
        value,
        text: rulesOf(input).text(value as never, input as never, words) || words.t("interview.none"),
    };
}

const pickedLabels = ({ picked, other }: AnswerValues["choice"], { options }: InputOf<"choice">) =>
    picked.map((value) =>
        value === OTHER ? other.trim() : (options.find((option) => option.value === value)?.label ?? value),
    );

export function amountText(value: number[], { t, locale }: Words) {
    const [from, to] = value.toSorted((a, b) => a - b).map((number) => numberIn(locale, number));
    return to === undefined || to === from ? from! : t("interview.amount.range", { from, to });
}

/** The side chosen in each pair, and how far when it isn't plain. Pairs left alone are out. */
export const leanings = (value: AnswerValues["tradeoff"], axes: InputOf<"tradeoff">["axes"], { t }: Words) =>
    axes.flatMap(({ id, from, to }) => {
        const lean = value[id];
        if (lean === undefined) return [];
        if (lean === 0)
            return [
                {
                    id,
                    side: t("interview.tradeoff.both", { from, to }),
                    degree: t("interview.tradeoff.even"),
                },
            ];
        return [
            {
                id,
                side: lean < 0 ? from : to,
                degree: Math.abs(lean) > 1 ? "" : t("interview.tradeoff.slightly"),
            },
        ];
    });

export const dutiesByColumn = (value: AnswerValues["matrix"], { rows, columns }: InputOf<"matrix">) =>
    columns
        .map((column) => ({ column, rows: rows.filter((row) => value[row]?.includes(column)) }))
        .filter((entry) => entry.rows.length > 0);
