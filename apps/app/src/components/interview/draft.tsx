import { useEffect, useRef, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { DraftPreviewSection, InterviewStep, Need } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { toTop } from "@/libs/to-top";
import { namesOf } from "@/libs/names";

/** An empty square, half filled, then checked. */
export function Mark({ status }: { status: Need["status"] }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "relative flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border-[1.5px] border-graphite/45 text-surface transition-colors",
                status === "covered" && "border-ink bg-ink",
                status === "partial" && "border-ink",
            )}
        >
            {status === "partial" && <span className="absolute inset-x-0 bottom-0 h-1/2 bg-ink" />}
            {status === "covered" && <Icon name="check" className="size-3.5" />}
        </span>
    );
}

/** The step that keeps a need from being covered, when its answer was put off. */
export const heldBy = (steps: InterviewStep[], need: string) =>
    steps.find(({ question, status }) => question.needId === need && status !== "answered");

/** Why a need isn't covered, in a few words. */
export function useWhy() {
    const { t, i18n } = useTranslation();
    return (steps: InterviewStep[], { id, status }: Need) => {
        const held = heldBy(steps, id);
        if (!held) return status === "partial" ? t("interview.panel.partial") : null;
        return held.status === "assigned"
            ? t("interview.waitingFor", { name: namesOf(held.assignees, i18n.resolvedLanguage) })
            : t("interview.skipped");
    };
}

/** The draft as it stands, drawn as the editor will show it and scrolled to the part written last. */
export function Draft({ title, sections }: { title: string; sections: DraftPreviewSection[] }) {
    const article = useRef<HTMLElement>(null);
    const before = useRef(sections);
    useEffect(() => {
        const changed = sections.find(
            ({ id, markdown }) =>
                markdown && before.current.find((old) => old.id === id)?.markdown !== markdown,
        );
        before.current = sections;
        if (!changed) return;
        const section = article.current!.querySelector(`[data-section="${CSS.escape(changed.id)}"]`);
        toTop(article.current!.parentElement!, section);
    }, [sections]);
    return (
        <article ref={article} className="document">
            <h1>{title}</h1>
            {sections.map(({ id, heading, markdown }, index) => (
                <section key={id} data-section={id}>
                    <h2 className={cn(!markdown && "text-muted")}>
                        {index + 1}. {heading}
                    </h2>
                    {markdown && <Written key={markdown.replace(IMAGE, "")} markdown={markdown} />}
                </section>
            ))}
        </article>
    );
}

const WRITE_MS = 700;
/** An image that arrives doesn't write its section again. */
const IMAGE = /!\[[^\]]*\]\([^)]*\)/g;

/** A draft section, appearing word by word. Give it its text as `key`. */
function Written({ markdown }: { markdown: string }) {
    const total = markdown.split(/\s+/).length;
    return (
        <RichTextView
            markdown={markdown}
            className="text-[17px] leading-7"
            draw={(text, start) =>
                text.split(" ").map((word, index) => (
                    <span
                        key={index}
                        className="animate-ink motion-reduce:animate-none"
                        style={
                            {
                                "--ink-delay": `${Math.round(((start + index) / total) * WRITE_MS)}ms`,
                            } as CSSProperties
                        }
                    >
                        {index > 0 && " "}
                        {word}
                    </span>
                ))
            }
        />
    );
}
