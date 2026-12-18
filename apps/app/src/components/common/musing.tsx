import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";

const TURN_MS = 2400;

/** Four blocks that light up in turn. */
export const MusingMark = ({ className }: { className?: string }) => (
    <span
        aria-hidden="true"
        className={cn("inline-grid size-3.5 shrink-0 grid-cols-2 gap-0.5 text-ink-soft", className)}
    >
        {[0, 1, 3, 2].map((place) => (
            <span
                key={place}
                className="animate-musing rounded-[1px] bg-current motion-reduce:animate-none"
                style={{ animationDelay: `${place * 200}ms` }}
            />
        ))}
    </span>
);

/** Shown while the AI works: lines that aren't to be taken literally. `label` is what assistive tech hears, when nothing beside it says it. */
export function Musing({
    about = "think",
    label,
    className,
}: {
    about?: "think" | "draw" | "look";
    label?: string;
    className?: string;
}) {
    const { t } = useTranslation();
    const lines = t(`musing.${about}`, { returnObjects: true });
    const [turn, setTurn] = useState(() => Math.floor(Math.random() * lines.length));
    useEffect(() => {
        const timer = setInterval(() => setTurn((last) => last + 1), TURN_MS);
        return () => clearInterval(timer);
    }, []);
    return (
        <span
            role={label && "status"}
            className={cn(
                "flex min-w-0 items-center gap-2.5 font-display text-sm leading-5 font-medium text-ink-soft",
                className,
            )}
        >
            {label && <span className="sr-only">{label}</span>}
            <MusingMark />
            <span
                key={turn}
                aria-hidden="true"
                className="min-w-0 animate-ink truncate motion-reduce:animate-none"
            >
                {lines[turn % lines.length]}…
            </span>
        </span>
    );
}
