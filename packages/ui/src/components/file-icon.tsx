import { cn } from "../libs/cn";
import { Icon, type IconName } from "./icon";

const SIZES = {
    md: { file: "h-10 w-8", glyph: "size-4.5 bottom-1.5" },
    lg: { file: "h-16.25 w-13", glyph: "size-6.5 bottom-2.75" },
} as const;

/** `onBrand` is for a steel ground, where the usual sheet would disappear. */
const TONES = {
    plain: { sheet: "fill-mark dark:fill-brand", fold: "fill-fold", ink: "text-ink-soft" },
    onBrand: {
        sheet: "fill-surface dark:fill-graphite",
        fold: "fill-brand-hover dark:fill-fold",
        ink: "text-ink-soft dark:text-surface",
    },
} as const;

/** A file as a file explorer draws it: a flat sheet with a folded corner and its kind's glyph. Decorative. */
export function FileIcon({
    glyph,
    size = "md",
    tone = "plain",
    className,
}: {
    glyph: IconName;
    size?: keyof typeof SIZES;
    tone?: keyof typeof TONES;
    className?: string;
}) {
    const { file, glyph: glyphClass } = SIZES[size];
    const { sheet, fold, ink } = TONES[tone];
    return (
        <span aria-hidden="true" className={cn("relative inline-block shrink-0", ink, file, className)}>
            <svg viewBox="0 0 48 60" className="absolute inset-0 size-full">
                <path d="M5 0H32L48 16V55a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Z" className={sheet} />
                <path d="M32 0V13a3 3 0 0 0 3 3H48Z" className={fold} />
            </svg>
            <Icon name={glyph} className={cn("absolute left-1/2 -translate-x-1/2", glyphClass)} />
        </span>
    );
}
