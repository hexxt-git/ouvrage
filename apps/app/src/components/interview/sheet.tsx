import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DraftPreviewSection, InterviewStep, Need } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { namesOf } from "@/libs/names";

/** The steel ground a sheet lies on, with its blocks. */
export function SteelGround({ className, children }: { className?: string; children: ReactNode }) {
    return (
        // Clipped, not hidden: what is hidden can still be scrolled by a focus or `scrollIntoView` inside.
        <div className={cn("relative flex min-h-0 flex-1 overflow-clip bg-brand", className)}>
            <span aria-hidden="true" className="absolute top-[16%] left-0 h-[22%] w-[30%] bg-graphite/7" />
            <span aria-hidden="true" className="absolute top-0 left-[30%] h-[16%] w-[38%] bg-graphite/7" />
            <span
                aria-hidden="true"
                className="absolute right-0 bottom-[12%] h-[24%] w-[24%] bg-graphite/7"
            />
            {children}
        </div>
    );
}

/** A sheet that runs off the bottom of the ground, with another under it. Paper stays white in dark mode. */
export function Sheet({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <div className={cn("paper relative flex min-h-0 w-full", className)}>
            <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 -bottom-10 origin-bottom rotate-2 rounded-lg border border-black/8 bg-[#eef1f3]"
            />
            <div
                tabIndex={-1}
                className="relative min-h-0 flex-1 overflow-y-auto rounded-t-lg bg-surface font-display text-ink-soft outline-none"
            >
                {children}
            </div>
        </div>
    );
}

/** Stands for text not written yet. */
const Bar = ({ className }: { className?: string }) => (
    <span aria-hidden="true" className={cn("my-1 block h-2.5 rounded-xs bg-hover", className)} />
);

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

/** The draft as it stands, scrolled to the part written last. */
export function Draft({ title, sections }: { title: string; sections: DraftPreviewSection[] }) {
    const article = useRef<HTMLElement>(null);
    const before = useRef(sections);
    useEffect(() => {
        const changed = sections.find(
            ({ id, markdown }) =>
                markdown && before.current.find((old) => old.id === id)?.markdown !== markdown,
        );
        before.current = sections;
        const section =
            changed && article.current?.querySelector<HTMLElement>(`[data-section="${changed.id}"]`);
        if (section)
            article.current!.parentElement!.scrollTo({
                top: section.offsetTop - 28,
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
            });
    }, [sections]);
    return (
        <article ref={article} className="flex flex-col gap-6.5 px-9 pt-9 pb-24">
            <h2 className="text-[26px] leading-8 font-bold tracking-[-0.02em] text-balance text-ink">
                {title}
            </h2>
            {sections.map(({ id, heading, markdown }, index) => (
                <section key={id} data-section={id} className="flex flex-col gap-2">
                    <h3 className={cn("text-base leading-6 font-bold text-ink", !markdown && "text-muted")}>
                        {index + 1}. {heading}
                    </h3>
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
            className="text-sm leading-5.5 text-pretty"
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
