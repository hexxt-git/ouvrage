import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Answer, AnswerValues, QuestionInput } from "@ouvrage/shared";
import { RichTextLine } from "@/components/common/rich-text/rich-text-view";
import { amountText, dutiesByColumn, leanings, numberIn, type Words } from "./answers";
import { monthName } from "./months";

const Quiet = ({ children }: { children: ReactNode }) => (
    <span className="font-medium text-muted">{children}</span>
);

/** Parts of an answer on one line, with commas between them. */
const listed = (parts: { key: string; part: ReactNode }[]) =>
    parts.map(({ key, part }, index) => (
        <Fragment key={key}>
            {index > 0 && <Quiet>, </Quiet>}
            <span>{part}</span>
        </Fragment>
    ));

/** An answer folded into a line or two: what was chosen in ink, what surrounds it quieter. */
export function AnswerText({ input, answer }: { input: QuestionInput; answer: Answer }) {
    const { t, i18n } = useTranslation();
    const words: Words = { t, locale: i18n.resolvedLanguage ?? "en" };
    return <span className="tabular-nums">{fold(input, answer, words)}</span>;
}

function fold(input: QuestionInput, { text, value }: Answer, words: Words): ReactNode {
    const { t, locale } = words;
    switch (input.type) {
        case "amount": {
            const amount = value as AnswerValues["amount"];
            return (
                <>
                    {amountText(amount, words)} {input.unit}
                    {input.per && (
                        <Quiet>
                            {" "}
                            {t("interview.amount.perShort", {
                                amount: amountText(
                                    amount.map((number) => number / input.per!.count),
                                    words,
                                ),
                                each: input.per.label,
                            })}
                        </Quiet>
                    )}
                </>
            );
        }
        case "timeline":
            return listed(
                input.milestones.map((name, index) => ({
                    key: name,
                    part: (
                        <>
                            <Quiet>{name}</Quiet>{" "}
                            {monthName((value as string[])[index]!, locale).replace(" ", "\u00a0")}
                        </>
                    ),
                })),
            );
        case "ranking":
            return listed(
                (value as string[]).map((item, index) => ({
                    key: item,
                    part: (
                        <>
                            <Quiet>{index + 1}</Quiet>
                            {"\u00a0"}
                            {item}
                        </>
                    ),
                })),
            );
        case "tradeoff":
            return listed(
                leanings(value as AnswerValues["tradeoff"], input.axes, words).map(
                    ({ id, side, degree }) => ({
                        key: id,
                        part: (
                            <>
                                {side} <Quiet>{degree}</Quiet>
                            </>
                        ),
                    }),
                ),
            );
        case "quantities":
            return listed(
                (value as AnswerValues["quantities"])
                    .filter(({ count }) => count > 0)
                    .map(({ name, count }) => ({
                        key: name,
                        part: (
                            <>
                                {numberIn(locale, count)}
                                {"\u00a0"}
                                <Quiet>{name}</Quiet>
                            </>
                        ),
                    })),
            );
        case "shares":
            return listed(
                (value as AnswerValues["shares"])
                    .filter(({ share }) => share > 0)
                    .map(({ item, share }) => ({
                        key: item,
                        part: (
                            <>
                                <Quiet>{item}</Quiet>
                                {"\u00a0"}
                                {share}
                                {input.unit === "%" && "%"}
                            </>
                        ),
                    })),
            );
        case "matrix": {
            const held = value as AnswerValues["matrix"];
            const open = input.rows.filter((row) => !held[row]?.length).length;
            return (
                <>
                    {listed(
                        dutiesByColumn(held, input).map(({ column, rows }) => ({
                            key: column,
                            part: (
                                <>
                                    {column} <Quiet>{rows.join(", ")}</Quiet>
                                </>
                            ),
                        })),
                    )}
                    {open > 0 && (
                        <>
                            <Quiet>, </Quiet>
                            {t("interview.matrix.open", { count: open })}
                        </>
                    )}
                </>
            );
        }
        case "proposals": {
            const items = value as AnswerValues["proposals"];
            const counts = (["keep", "change", "drop"] as const)
                .map((verdict) => ({
                    verdict,
                    count: items.filter((item) => item.verdict === verdict).length,
                }))
                .filter(({ count }) => count > 0);
            return listed(
                counts.map(({ verdict, count }) => ({
                    key: verdict,
                    part: t(`interview.proposals.count.${verdict}`, { count }),
                })),
            );
        }
        case "text":
        case "longText":
        case "choice":
            return <RichTextLine markdown={text} />;
        default:
            return text;
    }
}
