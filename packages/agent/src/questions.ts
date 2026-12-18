import { Type, type Static } from "typebox";
import {
    ANSWER_TEXT_MAX,
    READABLE_FILES,
    type AnswerValues,
    type InputOf,
    type Locale,
    type Question,
    type QuestionInput,
    type QuestionType,
} from "@ouvrage/shared";

/** The value the app keeps for what a person types beside the options. */
const OTHER = "other";

/** What is wrong with what the model wrote, in words that let it correct itself. */
export class Refused extends Error {}

const squash = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

export const slug = (text: string) => squash(text).replaceAll(" ", "-").slice(0, 60).replace(/-$/, "");

const strings = (description: string) => Type.Optional(Type.Array(Type.String(), { description }));

/** Flat: a union of every shape gives the model errors it can't read. */
export const questionSchema = Type.Object({
    id: Type.String({ description: "Two or three English words in kebab-case naming the subject." }),
    need: Type.String({
        description: "Id of the need it fills, one of `needs`. Empty only while the kind is unknown.",
    }),
    prompt: Type.String({ description: "The question, one sentence." }),
    help: Type.Optional(
        Type.String({ description: "One short line: how to answer, or what the answer decides." }),
    ),
    input: Type.Object({
        type: Type.String({
            description:
                "text, longText, choice, chips, amount, timeline, ranking, quantities, matrix, shares, proposals or files",
        }),
        placeholder: Type.Optional(Type.String()),
        options: Type.Optional(
            Type.Array(
                Type.Object({
                    label: Type.String(),
                    hint: Type.Optional(Type.String({ description: "What choosing it means, a few words." })),
                }),
            ),
        ),
        multiple: Type.Optional(Type.Boolean()),
        other: Type.Optional(Type.Boolean({ description: "Adds a free answer beside the options." })),
        suggestions: strings("Items to pick from, for chips and quantities."),
        unit: Type.Optional(Type.String()),
        min: Type.Optional(Type.Number()),
        max: Type.Optional(Type.Number()),
        step: Type.Optional(Type.Number()),
        range: Type.Optional(Type.Boolean({ description: "Ask for a lowest and a highest amount." })),
        per: Type.Optional(
            Type.Object(
                { count: Type.Number(), unit: Type.String(), label: Type.String() },
                {
                    description:
                        "Also show the amount divided by `count`, in `unit`, with a label like “per truck”.",
                },
            ),
        ),
        milestones: strings("For timeline, in order."),
        from: Type.Optional(Type.String({ description: "First month of the timeline, YYYY-MM." })),
        to: Type.Optional(Type.String({ description: "Last month of the timeline, YYYY-MM." })),
        items: strings("For ranking and shares: what is ranked or split. For proposals: the statements."),
        total: Type.Optional(Type.Number()),
        rows: strings("For matrix: the duties."),
        columns: strings("For matrix: the parties."),
    }),
    suggestion: Type.Optional(
        Type.Object(
            {
                value: Type.String({
                    description:
                        'The guess as JSON: a text in quotes, [8, 12] for a range, ["2027-03", "2027-09"] for a timeline, {"item": 40} for shares or quantities, {"row": ["column"]} for a matrix, the labels for a choice.',
                }),
                reason: Type.String({ description: "The known thing it comes from." }),
            },
            { description: "Only when something known supports a guess." },
        ),
    ),
});
export type WrittenQuestion = Static<typeof questionSchema>;

const TEXT_MAX = { prompt: 160, help: 220, label: 90, hint: 120, statement: 300 };

function texts(name: string, given: string[] | undefined, least: number, most: number, max = TEXT_MAX.label) {
    const list = (given ?? []).map((item) => item.trim()).filter(Boolean);
    const seen = new Set(list.map(squash));
    if (seen.size !== list.length) throw new Refused(`\`${name}\` names the same thing twice.`);
    if (list.length < least || list.length > most)
        throw new Refused(`\`${name}\` needs ${least} to ${most} items; it has ${list.length}.`);
    const long = list.find((item) => item.length > max);
    if (long) throw new Refused(`"${long.slice(0, 40)}…" in \`${name}\` is over ${max} characters.`);
    return list;
}

function within(name: string, value: string | undefined, max: number, required = true) {
    const text = value?.trim() ?? "";
    if (!text && required) throw new Refused(`\`${name}\` is empty.`);
    if (text.length > max) throw new Refused(`\`${name}\` is over ${max} characters: say it shorter.`);
    return text || undefined;
}

const isMonth = (text: unknown): text is string =>
    typeof text === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
const monthCount = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
/** Like 0.1 + 0.2, sums of steps aren't exact. */
const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

type Written = WrittenQuestion["input"];

const INPUTS: { [Type in QuestionType]: (written: Written, now: Date) => InputOf<Type> } = {
    text: ({ placeholder }) => ({
        type: "text",
        placeholder: within("placeholder", placeholder, 200, false),
    }),
    longText: ({ placeholder }) => ({
        type: "longText",
        placeholder: within("placeholder", placeholder, 300, false),
    }),
    choice: ({ options = [], multiple, other }) => {
        if (!options.length)
            throw new Refused(
                'A choice needs `options` in its input, like [{"label": "…", "hint": "…"}, {"label": "…", "hint": "…"}].',
            );
        const own = options.filter(({ label }) => !/^(other|autre|autres|others)\b/i.test(label.trim()));
        const labels = texts(
            "options",
            own.map(({ label }) => label),
            2,
            8,
        );
        const values = labels.map((label, index) => {
            const value = slug(label) || `option-${index + 1}`;
            return value === OTHER ? `${value}-${index + 1}` : value;
        });
        return {
            type: "choice",
            options: labels.map((label, index) => {
                const hint = within("hint", own[index]!.hint, TEXT_MAX.hint, false);
                const value =
                    values.indexOf(values[index]!) === index
                        ? values[index]!
                        : `${values[index]}-${index + 1}`;
                return { value, label, ...(hint && { hint }) };
            }),
            multiple: multiple ?? false,
            other: (other ?? false) || own.length < options.length,
        };
    },
    chips: ({ suggestions, placeholder }) => ({
        type: "chips",
        suggestions: texts("suggestions", suggestions, 2, 12, 60),
        placeholder: within("placeholder", placeholder, 100, false),
    }),
    amount: ({ unit, min, max, step, range, per }) => {
        if (min === undefined || max === undefined || step === undefined)
            throw new Refused("An amount needs `min`, `max` and `step`.");
        if (min < 0 || max <= min) throw new Refused("`max` must be over `min`, and neither below 0.");
        const steps = (max - min) / step;
        if (!(step > 0) || steps < 2 || steps > 2000)
            throw new Refused("`step` must cut the way from `min` to `max` into 2 to 2000 steps.");
        if (per && !(per.count > 0))
            throw new Refused("`per.count` must be over 0: leave `per` out if it isn't known.");
        return {
            type: "amount",
            unit: within("unit", unit, 40)!,
            min,
            max,
            step,
            range: range ?? false,
            ...(per && {
                per: {
                    count: per.count,
                    unit: within("per.unit", per.unit, 40)!,
                    label: within("per.label", per.label, 40)!,
                },
            }),
        };
    },
    timeline: ({ milestones, items, from, to }, now) => {
        const named = texts("milestones", milestones ?? items, 2, 8);
        if (named.some((name) => /^[\d\s/.-]+$/.test(name)))
            throw new Refused("`milestones` are the names of the steps, not their dates.");
        if (!isMonth(from) || !isMonth(to)) throw new Refused("`from` and `to` are months, like 2027-03.");
        const span = monthCount(to) - monthCount(from);
        if (span < named.length - 1 || span > 240)
            throw new Refused("`to` must leave room for the milestones after `from`, and at most 20 years.");
        if (to < now.toISOString().slice(0, 7)) throw new Refused("This timeline is in the past.");
        return { type: "timeline", milestones: named, from, to };
    },
    ranking: ({ items }) => ({ type: "ranking", items: texts("items", items, 2, 8) }),
    // Only scripted interviews, and those from before, have it.
    tradeoff: () => {
        throw new Refused("There is no `tradeoff` input: use a choice, or a ranking.");
    },
    quantities: ({ suggestions, unit, total }) => {
        if (total !== undefined && !(Number.isInteger(total) && total > 0))
            throw new Refused("`total` is a whole number over 0: leave it out if it isn't known.");
        return {
            type: "quantities",
            suggestions: texts("suggestions", suggestions, 2, 12),
            unit: within("unit", unit, 40)!,
            ...(total && { total }),
        };
    },
    matrix: ({ rows, columns }) => ({
        type: "matrix",
        rows: texts("rows", rows, 2, 10),
        columns: texts("columns", columns, 2, 5, 50),
    }),
    shares: ({ items, rows, unit, total, step }) => {
        const named = texts("items", items ?? rows, 2, 8);
        const whole = total ?? 100;
        const by = step ?? 5;
        if (
            !(whole > 0) ||
            !(by > 0) ||
            !same(Math.round(whole / by) * by, whole) ||
            whole / by < named.length
        )
            throw new Refused("`total` must be a multiple of `step`, with a step for each item at least.");
        return {
            type: "shares",
            items: named,
            unit: within("unit", unit ?? "%", 20)!,
            total: whole,
            step: by,
        };
    },
    proposals: ({ items, suggestions }) => ({
        type: "proposals",
        items: texts("items", items ?? suggestions, 2, 7, TEXT_MAX.statement).map((text, index) => ({
            id: `p${index + 1}`,
            text,
        })),
    }),
    files: () => ({ type: "files", accept: READABLE_FILES }),
};

const COMMON: Record<Locale, Set<string>> = {
    en: new Set(
        "the of and to is are for with your you what which who how many will must by on it be does do when where".split(
            " ",
        ),
    ),
    fr: new Set(
        "le la les des du et est sont pour avec votre vos vous quel quelle quels quelles qui combien par une un sur dans au aux que".split(
            " ",
        ),
    ),
};

/** Words that only one of the two languages has tell which one a text is in. */
export function isIn(locale: Locale, text: string): boolean {
    const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
    const count = (own: Locale) => words.filter((word) => COMMON[own].has(word)).length;
    const other = locale === "fr" ? "en" : "fr";
    return count(other) < 2 || count(locale) >= count(other);
}

/** The language a text is in; null when its words don't tell. */
export const languageOf = (text: string): Locale | null =>
    isIn("fr", text) === isIn("en", text) ? null : isIn("fr", text) ? "fr" : "en";

const LANGUAGES: Record<Locale, string> = { en: "English", fr: "French" };

/** A value written as JSON, or the bare text models write instead. */
function parsed(text: unknown): unknown {
    if (typeof text !== "string") return text;
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

/** The question as the app takes it. `Refused` says what is wrong with it. */
export function buildQuestion(
    written: WrittenQuestion,
    {
        taken,
        needs,
        locale,
        now = new Date(),
    }: { taken: { id: string; prompt: string }[]; needs: string[]; locale: Locale; now?: Date },
): Question {
    const id = slug(written.id);
    if (!id) throw new Refused("The question needs an id in English words.");
    if (taken.some((asked) => asked.id === id)) throw new Refused(`The question "${id}" was already asked.`);
    const prompt = within("prompt", written.prompt, TEXT_MAX.prompt)!;
    const again = taken.find((asked) => squash(asked.prompt) === squash(prompt));
    if (again) throw new Refused(`This was already asked, as "${again.id}".`);
    const help = within("help", written.help, TEXT_MAX.help, false);
    const { items = [], options = [], rows = [] } = written.input;
    for (const text of [
        prompt,
        help ?? "",
        [...items, ...rows, ...options.flatMap(({ label, hint }) => [label, hint ?? ""])].join(" "),
    ])
        if (!isIn(locale, text))
            throw new Refused(`This interview is in ${LANGUAGES[locale]}: write the whole question in it.`);
    if (needs.length && !needs.includes(written.need ?? ""))
        throw new Refused(`\`need\` must be one of: ${needs.join(", ")}.`);
    const type = written.input.type as QuestionType;
    if (!Object.hasOwn(INPUTS, type))
        throw new Refused(`There is no "${type}" input. There are: ${Object.keys(INPUTS).join(", ")}.`);
    const input = INPUTS[type](written.input, now);
    const { suggestion } = written;
    if (!suggestion || !suggestion.value || suggestion.value === '""')
        return { id, prompt, ...(help && { help }), ...(needs.length && { needId: written.need }), input };
    if (type === "proposals" || type === "files")
        throw new Refused(`"${type}" takes no suggestion: leave it out.`);
    const value = valueFor(input, parsed(suggestion.value));
    if (
        input.type === "amount" &&
        (value as number[]).some((number) => number < input.min || number > input.max)
    )
        throw new Refused("The suggested amount is outside `min` and `max`.");
    if (
        input.type === "timeline" &&
        (value as string[]).some((month) => month < input.from || month > input.to)
    )
        throw new Refused("A suggested month is outside `from` and `to`.");
    return {
        id,
        prompt,
        ...(help && { help }),
        ...(needs.length && { needId: written.need }),
        input,
        suggestion: { value, reason: within("suggestion.reason", suggestion.reason, 220)! },
    };
}

const list = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : [raw]);
const record = (raw: unknown) =>
    raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

const numberOf = (raw: unknown) => {
    const number =
        typeof raw === "string" ? Number(raw.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")) : raw;
    if (typeof number !== "number" || !Number.isFinite(number) || number < 0)
        throw new Refused(`"${String(raw)}" isn't a number of 0 or more.`);
    return number;
};

const oneOf = (items: string[], given: unknown, what: string) => {
    const found = items.find((item) => squash(item) === squash(String(given)));
    if (found === undefined)
        throw new Refused(`"${String(given)}" isn't one of the ${what}: ${items.join("; ")}.`);
    return found;
};

const textValue = (raw: unknown) => {
    if (typeof raw !== "string" || !raw.trim()) throw new Refused("The value must be text.");
    return raw.trim().slice(0, ANSWER_TEXT_MAX);
};

const VALUES: { [Type in QuestionType]: (input: InputOf<Type>, raw: unknown) => AnswerValues[Type] } = {
    text: (_, raw) => textValue(raw),
    longText: (_, raw) => textValue(raw),
    choice: ({ options, multiple, other }, raw) => {
        const given = record(raw);
        const typed = [...list(given ? (given.picked ?? []) : raw), ...(given?.other ? [given.other] : [])]
            .map(String)
            .filter((item) => item.trim() && item !== OTHER);
        const picked: string[] = [];
        const free: string[] = [];
        for (const item of typed) {
            const found = options.find(
                ({ value, label }) => value === item || squash(label) === squash(item),
            );
            if (found) picked.push(found.value);
            else free.push(item.trim());
        }
        if (free.length && !other)
            throw new Refused(
                `"${free[0]}" isn't one of the options: ${options.map(({ label }) => label).join("; ")}.`,
            );
        if (free.length) picked.push(OTHER);
        const once = [...new Set(picked)];
        if (!once.length) throw new Refused("Nothing is picked.");
        if (once.length > 1 && !multiple) throw new Refused("Only one option can be picked.");
        return { picked: once, other: free.join(", ") };
    },
    chips: (_, raw) => {
        const items = [
            ...new Set(
                list(raw)
                    .map((item) => String(item).trim())
                    .filter(Boolean),
            ),
        ];
        if (!items.length) throw new Refused("The list is empty.");
        return items.slice(0, 40);
    },
    amount: ({ range }, raw) => {
        const numbers = list(raw).map(numberOf);
        if (range && numbers.length === 1) return [numbers[0]!, numbers[0]!];
        if (numbers.length !== (range ? 2 : 1))
            throw new Refused(range ? "A range has two numbers." : "The value is one number.");
        return numbers.toSorted((a, b) => a - b);
    },
    timeline: ({ milestones }, raw) => {
        const named = record(raw);
        const months = named
            ? milestones.map(
                  (milestone) =>
                      Object.entries(named).find(([key]) => squash(key) === squash(milestone))?.[1],
              )
            : list(raw);
        if (months.length !== milestones.length || !months.every(isMonth))
            throw new Refused(
                `The value is ${milestones.length} months like 2027-03, one for each of: ${milestones.join("; ")}.`,
            );
        if (months.some((month, index) => index && month < months[index - 1]!))
            throw new Refused("The months must follow the order of the milestones.");
        return months;
    },
    ranking: ({ items }, raw) => {
        const order = list(raw).map((item) => oneOf(items, item, "items"));
        if (new Set(order).size !== items.length || order.length !== items.length)
            throw new Refused(
                `The value is all of these, once each, the most important first: ${items.join("; ")}.`,
            );
        return order;
    },
    tradeoff: ({ axes }, raw) => {
        const named = record(raw);
        const leans = named
            ? Object.entries(named).map(([key, lean]): [string, number] => {
                  const axis = axes.find(({ id, from, to }) =>
                      [id, from, to].some((name) => squash(name) === squash(key)),
                  );
                  if (!axis) throw new Refused(`There is no axis "${key}".`);
                  return [axis.id, Number(lean)];
              })
            : list(raw).flatMap((lean, index): [string, number][] =>
                  lean === null || !axes[index] ? [] : [[axes[index].id, Number(lean)]],
              );
        if (!leans.length || leans.some(([, lean]) => !Number.isInteger(lean) || Math.abs(lean) > 2))
            throw new Refused(
                "The value is a whole number from -2 (all `from`) to 2 (all `to`) for each axis, in order.",
            );
        return Object.fromEntries(leans);
    },
    quantities: (_, raw) => {
        const named = record(raw);
        const lines =
            named && !("name" in named)
                ? Object.entries(named).map(([name, count]) => ({ name, count }))
                : list(raw);
        const made = lines.map((line) => {
            const { name, count } = (record(line) ?? {}) as { name?: unknown; count?: unknown };
            if (typeof name !== "string" || !name.trim())
                throw new Refused('The value is a list like [{"name": "…", "count": 3}].');
            return { name: name.trim(), count: Math.round(numberOf(count)) };
        });
        if (!made.some(({ count }) => count > 0)) throw new Refused("Nothing is counted.");
        return made;
    },
    matrix: ({ rows, columns }, raw) => {
        const named = record(raw);
        const entries = named
            ? Object.entries(named)
            : list(raw).map((line): [string, unknown] => {
                  const { row, columns: marked } = (record(line) ?? {}) as {
                      row?: unknown;
                      columns?: unknown;
                  };
                  return [String(row ?? ""), marked];
              });
        const made = Object.fromEntries(
            entries.map(([row, marked]) => [
                oneOf(rows, row, "rows"),
                list(marked ?? []).map((column) => oneOf(columns, column, "columns")),
            ]),
        );
        if (!Object.values(made).some((marked) => marked.length)) throw new Refused("Nothing is marked.");
        return made;
    },
    shares: ({ items, total }, raw) => {
        const named = record(raw);
        const given = named
            ? Object.entries(named)
            : list(raw).map((line, index): [string, unknown] => {
                  const own = record(line);
                  return own ? [String(own.item ?? ""), own.share] : [items[index] ?? "", line];
              });
        const shares = new Map(given.map(([item, share]) => [oneOf(items, item, "items"), numberOf(share)]));
        const made = items.map((item) => ({ item, share: shares.get(item) ?? 0 }));
        const sum = made.reduce((all, { share }) => all + share, 0);
        if (!same(sum, total)) throw new Refused(`The shares add up to ${sum} and must add up to ${total}.`);
        return made;
    },
    proposals: ({ items }, raw) => {
        const given = list(raw).map((line) => (record(line) ?? {}) as Record<string, unknown>);
        return items.map(({ id, text }) => {
            const own = given.find((line) => line.id === id);
            const verdict = own?.verdict === "change" || own?.verdict === "drop" ? own.verdict : "keep";
            const changed = typeof own?.text === "string" ? own.text.trim() : "";
            if (verdict === "change" && !changed) throw new Refused(`Give the corrected text of "${id}".`);
            return { id, verdict, text: verdict === "change" ? changed : text };
        });
    },
    files: () => {
        throw new Refused("Files can't be answered with a value.");
    },
};

/** What the model wrote for an input, as the raw value the app keeps for it. */
export function valueFor(input: QuestionInput, raw: unknown): unknown {
    const wrapped = record(raw);
    const own = wrapped && Object.keys(wrapped).length === 1 && "value" in wrapped ? wrapped.value : raw;
    return VALUES[input.type](input as never, own);
}

const WORDS = {
    en: { to: "to", and: "and", even: "equally", slightly: "slightly" },
    fr: { to: "à", and: "et", even: "autant l'un que l'autre", slightly: "un peu" },
};

/** A value in the same plain words the app makes of it. */
export function wordsFor(input: QuestionInput, value: unknown, locale: Locale): string {
    const words = WORDS[locale];
    const number = (amount: number) =>
        new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount);
    const make: { [Type in QuestionType]: (input: InputOf<Type>, value: AnswerValues[Type]) => string } = {
        text: (_, text) => text,
        longText: (_, text) => text,
        choice: ({ options }, { picked, other }) =>
            picked
                .map((own) =>
                    own === OTHER ? other : (options.find(({ value }) => value === own)?.label ?? own),
                )
                .join(", "),
        chips: (_, items) => items.join(", "),
        amount: ({ unit }, [from, to]) =>
            `${to === undefined || to === from ? number(from!) : `${number(from!)} ${words.to} ${number(to)}`} ${unit}`,
        timeline: ({ milestones }, months) => {
            const format = new Intl.DateTimeFormat(locale, {
                month: "short",
                year: "numeric",
                timeZone: "UTC",
            });
            return milestones
                .map((name, index) => `${name} ${format.format(new Date(`${months[index]}-01T00:00:00Z`))}`)
                .join(", ");
        },
        ranking: (_, items) => items.map((item, index) => `${index + 1}. ${item}`).join(", "),
        tradeoff: ({ axes }, leans) =>
            axes
                .flatMap(({ id, from, to }) => {
                    const lean = leans[id];
                    if (lean === undefined) return [];
                    if (!lean) return [`${from} ${words.and} ${to} (${words.even})`];
                    const side = lean < 0 ? from : to;
                    return [Math.abs(lean) > 1 ? side : `${side} (${words.slightly})`];
                })
                .join(", "),
        quantities: (_, lines) =>
            lines
                .filter(({ count }) => count > 0)
                .map(({ name, count }) => `${number(count)} ${name}`)
                .join(", "),
        matrix: ({ rows, columns }, marked) =>
            columns
                .map((column) => ({ column, own: rows.filter((row) => marked[row]?.includes(column)) }))
                .filter(({ own }) => own.length)
                .map(({ column, own }) => `${column}: ${own.join(", ")}`)
                .join(". "),
        shares: ({ unit }, lines) =>
            lines.map(({ item, share }) => `${item} ${share}${unit === "%" ? "%" : ""}`).join(", "),
        proposals: (_, lines) =>
            lines
                .filter(({ verdict }) => verdict !== "drop")
                .map(({ text }) => text)
                .join(" "),
        files: (_, files) => files.map(({ name }) => name).join(", "),
    };
    return make[input.type](input as never, value as never).slice(0, ANSWER_TEXT_MAX);
}

/** How the raw value of an input is written, told to the model beside the question. */
export function valueForm(input: QuestionInput): string {
    switch (input.type) {
        case "text":
            return "a short text";
        case "longText":
            return "a text";
        case "choice":
            return `${input.multiple ? "a list of the labels that apply" : "the one label that applies"}, among: ${input.options.map(({ label }) => label).join("; ")}${input.other ? "; or a few words of your own when none fits" : ""}`;
        case "chips":
            return "a list of short items";
        case "amount":
            return `${input.range ? "two numbers, the lowest and the highest" : "one number"}, in ${input.unit}`;
        case "timeline":
            return `a list of months written YYYY-MM, one for each of: ${input.milestones.join("; ")}`;
        case "ranking":
            return `all of these, the most important first: ${input.items.join("; ")}`;
        case "tradeoff":
            return `a list of whole numbers from -2 to 2, one per line: ${input.axes.map(({ from, to }) => `"${from}" (-2) to "${to}" (2)`).join("; ")}`;
        case "quantities":
            return `a list like [{"name": "…", "count": 3}], counted in ${input.unit}`;
        case "matrix":
            return `an object giving, for each of the rows ${input.rows.join("; ")}, the list of those in charge among: ${input.columns.join("; ")}`;
        case "shares":
            return `a list like [{"item": "…", "share": 10}] over ${input.items.join("; ")}, adding up to ${input.total} ${input.unit}`;
        case "proposals":
            return `a list like [{"id": "p1", "verdict": "keep", "text": ""}] with verdict keep, change (then \`text\` is the corrected statement) or drop, for: ${input.items.map(({ id, text }) => `${id}: ${text}`).join("; ")}`;
        case "files":
            return "nothing";
    }
}
