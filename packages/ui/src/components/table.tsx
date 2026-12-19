import type { ComponentProps, ReactNode, Ref } from "react";
import { Button } from "@ui-sdk/react/button";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

/** A data table on a bordered card: toolbar above, footer below, rows that breathe. */
export function TableCard({ className, ...props }: ComponentProps<"section">) {
    return (
        <section
            className={cn(
                "flex min-h-0 flex-1 flex-col rounded-card border border-table-line bg-surface",
                className,
            )}
            {...props}
        />
    );
}

export function TableToolbar({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            className={cn(
                "flex flex-wrap items-center gap-3 border-b border-table-line p-4 max-md:gap-2 max-md:p-3",
                className,
            )}
            {...props}
        />
    );
}

export function TableFooter({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            className={cn(
                "mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-table-line px-5 py-3.5 tabular-nums max-md:px-4 max-md:py-2.5",
                className,
            )}
            {...props}
        />
    );
}

/**
 * On a phone each row is a few lines: the first cell, the last one at its end when it holds a menu, then the others
 * under the first, side by side. `--lead` is as wide as what the first cell starts with, an icon or a face, for the
 * rest to line up with its words. The header is a strip that scrolls, and only there when it sorts.
 */
const stackedClass = cn(
    "max-md:block max-md:[&>tbody]:block max-md:[&>thead]:block max-md:[&>thead:not(:has(button))]:hidden",
    "max-md:[&>thead>tr]:relative max-md:[&>thead>tr]:flex max-md:[&>thead>tr]:items-center max-md:[&>thead>tr]:overflow-x-auto max-md:[&>thead>tr]:scrollbar-none",
    "max-md:[&>thead>tr]:border-b max-md:[&>thead>tr]:border-table-line max-md:[&>thead>tr>th]:flex max-md:[&>thead>tr>th]:h-10 max-md:[&>thead>tr>th]:w-auto max-md:[&>thead>tr>th]:shrink-0 max-md:[&>thead>tr>th]:items-center max-md:[&>thead>tr>th]:border-0 max-md:[&>thead>tr>th]:px-4",
    "max-md:[&>tbody>tr]:flex max-md:[&>tbody>tr]:flex-wrap max-md:[&>tbody>tr]:items-center max-md:[&>tbody>tr]:gap-x-2.5 max-md:[&>tbody>tr]:gap-y-1 max-md:[&>tbody>tr:has(>td+td)]:ps-[calc(1rem+var(--lead,0px))] max-md:[&>tbody>tr:has(>td+td)]:pe-4 max-md:[&>tbody>tr:has(>td+td)]:py-3",
    "max-md:[&>tbody>tr>td]:h-auto max-md:[&>tbody>tr>td]:w-auto max-md:[&>tbody>tr>td]:min-w-0 max-md:[&>tbody>tr>td:empty]:hidden max-md:[&>tbody>tr>td:only-child]:flex-1",
    "max-md:[&>tbody>tr:has(>td+td)>td]:p-0",
    "max-md:[&>tbody>tr>td:first-child:not(:only-child)]:-ms-(--lead,0px) max-md:[&>tbody>tr>td:first-child:not(:only-child)]:flex-[1_1_calc(100%+var(--lead,0px)-3.25rem)]",
    "max-md:[&>tbody>tr>td:not(:first-child)]:order-2 max-md:[&>tbody>tr>td:last-child:has(button)]:order-1",
);

/** Cells own their borders: collapsed ones draw at half width and don't follow the sticky header. */
export function Table({
    className,
    stacked = false,
    scrollRef,
    ...props
}: ComponentProps<"table"> & {
    /** On a phone its rows are read from top to bottom, not sideways. */
    stacked?: boolean;
    /** The element that scrolls, for `VirtualRows`. */
    scrollRef?: Ref<HTMLDivElement>;
}) {
    return (
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
            <table
                className={cn(
                    "w-full border-separate border-spacing-0 text-start tabular-nums",
                    stacked && stackedClass,
                    className,
                )}
                {...props}
            />
        </div>
    );
}

export function TableHead({ className, ...props }: ComponentProps<"thead">) {
    return <thead className={cn("sticky top-0 z-[2] bg-band", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
    return (
        <tr
            className={cn("transition-colors [tbody>&]:even:bg-raised [tbody>&]:hover:bg-hover", className)}
            {...props}
        />
    );
}

export function TableHeader({ className, ...props }: ComponentProps<"th">) {
    return (
        <th
            scope="col"
            className={cn(
                "h-12 border-b border-table-line px-5 text-start align-middle font-display text-help font-semibold whitespace-nowrap text-muted uppercase",
                className,
            )}
            {...props}
        />
    );
}

export type SortDirection = "asc" | "desc";

/** A column whose name sorts by it; `direction` is null while another column does. */
export function TableSortHeader({
    direction,
    onSort,
    children,
    ...props
}: Omit<ComponentProps<typeof TableHeader>, "aria-sort"> & {
    direction: SortDirection | null;
    onSort: () => void;
}) {
    return (
        <TableHeader
            aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : "none"}
            {...props}
        >
            <Button
                onClick={onSort}
                className={cn(
                    "-mx-1.5 inline-flex h-8 cursor-pointer items-center gap-1 rounded-button px-1.5 uppercase outline-none",
                    "transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
                    direction && "text-ink-soft",
                )}
            >
                {children}
                <SortIcon direction={direction} />
            </Button>
        </TableHeader>
    );
}

/** Both chevrons always; the direction not in use is dimmed. */
function SortIcon({ direction }: { direction: SortDirection | null }) {
    const half = "absolute inset-0 size-4 transition-opacity";
    return (
        <span aria-hidden="true" className="relative size-4 shrink-0">
            <Icon
                name="chevron-up-down"
                className={cn(half, "[clip-path:inset(0_0_50%_0)]", direction !== "asc" && "opacity-40")}
            />
            <Icon
                name="chevron-up-down"
                className={cn(half, "[clip-path:inset(50%_0_0_0)]", direction !== "desc" && "opacity-40")}
            />
        </span>
    );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
    return (
        <td
            className={cn("h-18 px-5 align-middle font-display text-[15px] text-ink", className)}
            {...props}
        />
    );
}

export function TableEmpty({ colSpan, children }: { colSpan: number; children: ReactNode }) {
    return (
        <tr>
            <td
                colSpan={colSpan}
                className="px-5 py-16 text-center font-display text-subtitle font-medium text-balance whitespace-pre-line text-muted"
            >
                {children}
            </td>
        </tr>
    );
}

/** Rows that stand for those still loading; `cells` draws one, a skeleton per column. */
export function TableSkeleton({
    rows,
    cells,
    cellClassName,
}: {
    rows: number;
    cells: ReactNode[];
    cellClassName?: string;
}) {
    return Array.from({ length: rows }, (_, row) => (
        <tr key={row} aria-hidden="true" className="even:bg-raised">
            {cells.map((cell, column) => (
                <TableCell key={column} className={cellClassName}>
                    {cell}
                </TableCell>
            ))}
        </tr>
    ));
}

const TONES = {
    neutral: "bg-hover text-ink-soft",
    positive: "bg-positive-soft text-positive",
    waiting: "bg-waiting-soft text-waiting",
    negative: "bg-negative-soft text-negative",
} as const;

/** A small status pill with a dot. */
export function Badge({
    tone = "neutral",
    dot = false,
    className,
    children,
}: {
    tone?: keyof typeof TONES;
    dot?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-display text-[13px] font-semibold whitespace-nowrap tabular-nums",
                TONES[tone],
                className,
            )}
        >
            {dot && (
                <span
                    aria-hidden="true"
                    className="size-1.5 animate-pop-in rounded-full bg-current motion-reduce:animate-none"
                />
            )}
            {children}
        </span>
    );
}

const TINTS = ["bg-person-1", "bg-person-2", "bg-person-3", "bg-person-4", "bg-person-5"];

/** The same address always gets the same colour, however it is typed. */
const tintOf = (email: string) =>
    TINTS[
        [...email.trim().toLowerCase()].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) %
            TINTS.length
    ];

/**
 * Initials on a disc in the colour of the person's email, dark when it isn't known. Decorative, so name
 * what holds it. `PersonCard` shows who it is on hover, unless the address is all there is to say.
 */
export function Avatar({
    name,
    email,
    className,
}: {
    name: string;
    email: string | null;
    className?: string;
}) {
    const initials =
        name
            .split("@")[0]!
            .split(/[\s._-]+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]!.toUpperCase())
            .join("") || "?";
    return (
        <span
            aria-hidden="true"
            data-people={email && email !== name ? JSON.stringify([{ name, email }]) : undefined}
            className={cn(
                "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-graphite font-display text-[13px] font-bold text-surface",
                email && [tintOf(email), "text-white"],
                className,
            )}
        >
            {initials}
        </span>
    );
}

/** Circles, the one that counts the rest included. */
const STACK_MAX = 3;

/** Several people, overlapping; their names are read out, and `PersonCard` lists them all on hover. */
export function AvatarStack({
    people,
    className,
}: {
    people: { name: string; email: string }[];
    className?: string;
}) {
    const names = people.map(({ name }) => name);
    const shown = people.length > STACK_MAX ? people.slice(0, STACK_MAX - 1) : people;
    const rest = people.length - shown.length;
    const disc = "-ms-1.5 size-9 text-[11px] ring-2 ring-surface first:ms-0";
    return (
        <span className={cn("flex", className)}>
            <span className="sr-only">{names.join(", ")}</span>
            <span aria-hidden="true" data-group="" data-people={JSON.stringify(people)} className="flex">
                {shown.map(({ name, email }) => (
                    <Avatar key={email} name={name} email={email} className={disc} />
                ))}
                {rest > 0 && (
                    <span
                        className={cn(
                            "inline-flex items-center justify-center rounded-full bg-hover font-display font-bold text-ink-soft tabular-nums",
                            disc,
                        )}
                    >
                        +{rest}
                    </span>
                )}
            </span>
        </span>
    );
}
