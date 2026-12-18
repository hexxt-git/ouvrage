import type { ReactNode } from "react";

export type FigureItem = { label: string; value: ReactNode; note: ReactNode };

/** The workspace's figures in a row. */
export function Figures({ items }: { items: FigureItem[] }) {
    return (
        <div className="grid gap-4 font-display sm:grid-cols-2 xl:grid-cols-4">
            {items.map(({ label, value, note }) => (
                <div
                    key={label}
                    className="flex min-w-0 items-center justify-between gap-2.5 rounded-panel bg-strip px-4.5 py-3.5 short:py-2.5"
                >
                    <div className="flex min-w-0 flex-col gap-0.5">
                        <p className="text-[15px] leading-5 font-semibold text-balance text-ink">{label}</p>
                        <div className="truncate text-[13px] leading-4.5 font-medium text-ink-soft short:hidden">
                            {note}
                        </div>
                    </div>
                    <div className="shrink-0 text-[2.25rem] leading-11 font-extrabold tracking-[-0.03em] text-ink tabular-nums">
                        {value}
                    </div>
                </div>
            ))}
        </div>
    );
}
