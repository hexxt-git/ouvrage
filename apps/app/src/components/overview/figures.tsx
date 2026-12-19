import type { ReactNode } from "react";

export type FigureItem = { label: string; value: ReactNode; note: ReactNode };

/** The workspace's figures in a row. */
export function Figures({ items }: { items: FigureItem[] }) {
    return (
        <div className="grid grid-cols-2 gap-4 font-display max-md:gap-2.5 xl:grid-cols-4">
            {items.map(({ label, value, note }) => (
                <div
                    key={label}
                    className="flex min-w-0 items-center justify-between gap-2.5 rounded-panel bg-strip px-4.5 py-3.5 short:py-2.5 max-md:flex-col-reverse max-md:items-start max-md:justify-end max-md:gap-0.5 max-md:px-4 max-md:py-3"
                >
                    <div className="flex min-w-0 flex-col gap-0.5 max-md:*:text-sm">
                        <p className="text-[15px] leading-5 font-semibold text-balance text-ink">{label}</p>
                        <div className="truncate text-[13px] leading-4.5 font-medium text-ink-soft short:hidden max-md:hidden">
                            {note}
                        </div>
                    </div>
                    <div className="shrink-0 text-[2.25rem] leading-11 max-md:text-[1.75rem] max-md:leading-9 font-extrabold tracking-[-0.03em] text-ink tabular-nums">
                        {value}
                    </div>
                </div>
            ))}
        </div>
    );
}
