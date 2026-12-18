import { useEffect, useEffectEvent, type ReactNode, type Ref } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

export type VirtualRowProps = {
    ref: Ref<HTMLTableRowElement>;
    "data-index": number;
    "aria-rowindex": number;
};

/**
 * The body of a long table, with only the rows near the viewport in the DOM. `scroller` is the element
 * from `Table`'s `scrollRef`, held in state: the rows can only be placed once it exists. Give the table
 * `table-fixed` and column widths, or the columns shift as rows come and go.
 */
export function VirtualRows({
    count,
    scroller,
    estimateRowHeight,
    columnCount,
    getKey,
    children,
    canLoadMore = false,
    onLoadMore,
    loadAhead = 15,
}: {
    count: number;
    scroller: HTMLElement | null;
    estimateRowHeight: number;
    columnCount: number;
    getKey: (index: number) => string | number;
    /** Renders one row, spreading the props on its `TableRow`. */
    children: (index: number, props: VirtualRowProps) => ReactNode;
    /** False while a page is loading or when there are none left. */
    canLoadMore?: boolean;
    onLoadMore?: () => void;
    /** How many rows before the end the next page is asked for. */
    loadAhead?: number;
}) {
    // The virtualizer is one mutable object: compiled, its rows would never update.
    "use no memo";
    const virtualizer = useVirtualizer({
        count,
        getScrollElement: () => scroller,
        estimateSize: () => estimateRowHeight,
        getItemKey: getKey,
        overscan: 8,
    });
    const items = virtualizer.getVirtualItems();
    const first = items[0];
    const last = items.at(-1);
    const after = last ? virtualizer.getTotalSize() - last.end : 0;

    const nearEnd = last !== undefined && last.index >= count - loadAhead;
    const loadMore = useEffectEvent(() => onLoadMore?.());
    useEffect(() => {
        if (nearEnd && canLoadMore) loadMore();
    }, [nearEnd, canLoadMore]);

    return (
        <tbody>
            {/* Stripes count DOM position: a second spacer keeps each row's stripe tied to its index. */}
            {first && first.index % 2 === 0 && <tr aria-hidden="true" />}
            <Spacer height={first?.start ?? 0} columnCount={columnCount} />
            {items.map((item) =>
                children(item.index, {
                    ref: virtualizer.measureElement,
                    "data-index": item.index,
                    "aria-rowindex": item.index + 2,
                }),
            )}
            {after > 0 && <Spacer height={after} columnCount={columnCount} />}
        </tbody>
    );
}

function Spacer({ height, columnCount }: { height: number; columnCount: number }) {
    return (
        <tr aria-hidden="true">
            <td colSpan={columnCount} className="p-0" style={{ height }} />
        </tr>
    );
}
