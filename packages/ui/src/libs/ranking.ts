import {
    createChange,
    createReorder,
    definePrimitive,
    elements,
    type ChangeDetails,
    type ReorderDraft,
    type ReorderMessage,
    type ReorderReason,
} from "@ui-sdk/core";
import { flushSync } from "react-dom";

export type RankingOptions = {
    value: string[];
    onValueChange?: (value: string[], details: ChangeDetails<ReorderReason>) => void;
    /** What screen readers hear at each step. */
    message?: (message: ReorderMessage) => string;
};

type RankingState = { value: string[]; moving: ReorderDraft | null };

const GLIDE = { id: "glide", duration: 180, easing: "ease-out" };

function glide(list: () => { key: string; el: HTMLElement }[], commit: () => void) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return commit();
    const before = new Map(list().map(({ key, el }) => [key, el.getBoundingClientRect().y]));
    flushSync(commit);
    const items = list().filter(({ el }) => !el.hasAttribute("data-dragging"));
    for (const { el } of items)
        el.getAnimations()
            .find(({ id }) => id === GLIDE.id)
            ?.cancel();
    const after = items.map(({ el }) => el.getBoundingClientRect().y);
    items.forEach(({ key, el }, index) => {
        const y = (before.get(key) ?? after[index]!) - after[index]!;
        if (y) el.animate({ transform: [`translateY(${y}px)`, "none"] }, GLIDE);
    });
}

/** A list put in order by dragging a row, with the keys on its grip, or with its two arrow buttons. */
export const ranking = definePrimitive({
    name: "ranking",
    options: { value: "list", onValueChange: "callback", message: "value" },
    controlled: ["value"],
    state: (options: RankingOptions): RankingState => ({ value: options.value, moving: null }),
    sync: (options) => ({ value: options.value }),
    api: (context) => {
        const change = createChange(context);
        const reorder = createReorder(context, {
            slot: "item",
            key: "value",
            draft: "moving",
            set: (value, details) => change("value", value, details),
            label: (key) => key,
            message: (message) => context.options().message?.(message) ?? message.label,
            step: (commit) => glide(() => elements(context, "item"), commit),
        });
        const order = () => reorder.order(context.store.get());
        const move = (key: string, index: number) => {
            let moved = false;
            glide(
                () => elements(context, "item"),
                () => {
                    moved = reorder.move(key, index);
                },
            );
            return moved;
        };
        return {
            reorder,
            order,
            move,
            shift: (key: string, by: number) => {
                const index = order().indexOf(key) + by;
                return index >= 0 && index < order().length && move(key, index);
            },
        };
    },
    slots: (slot) => ({
        root: slot<object, { order: string[] }>({
            role: "list",
            state: (state, { api }) => ({ order: api.reorder.order(state) }),
        }),
        item: slot<{ value: string }>({
            role: "listitem",
            props: { value: "string" },
            attrs: (state, { api, key }) => ({
                "data-moving": api.reorder.moving(state, key) ? "" : undefined,
                "data-dragging": api.reorder.dragging(state, key) ? "" : undefined,
            }),
            on: {
                // A finger has to be able to scroll the page from a row: touch drags by the grip.
                pointerdown: (event, { api, key }) => {
                    if (event.pointerType !== "touch" && !(event.target as Element).closest("button"))
                        api.reorder.pointerdown(event, key);
                },
            },
            bind: (el, part) => part.api.reorder.bind(el, part),
        }),
        grip: slot<{ value: string }>({
            props: { value: "string" },
            attrs: () => ({ type: "button", style: "touch-action:none" }),
            on: {
                keydown: (event, { api, key }) => void api.reorder.keydown(event, key),
                pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
            },
        }),
        up: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, { api, key }) => ({
                type: "button",
                "aria-disabled": api.reorder.order(state)[0] === key ? "true" : undefined,
            }),
            press: ({ api, key }) => void api.shift(key, -1),
        }),
        down: slot<{ value: string }>({
            props: { value: "string" },
            attrs: (state, { api, key }) => ({
                type: "button",
                "aria-disabled": api.reorder.order(state).at(-1) === key ? "true" : undefined,
            }),
            press: ({ api, key }) => void api.shift(key, 1),
        }),
    }),
    agent: {
        actions: ["move"],
        items: (api) => api.order().map((value) => ({ value, label: value })),
    },
});
