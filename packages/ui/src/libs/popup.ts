import { cn } from "./cn";

/** How far every popup stands from what opened it, in pixels. The wrappers set it: call sites don't. */
export const POPUP_GAP = 6;

/** For a popup's content: on a small touch screen it is a sheet at the bottom, with a bar that says it can be swiped away. */
export const sheetClass = cn(
    "sheet:w-full sheet:max-w-none sheet:max-h-(--available-height) sheet:overflow-y-auto sheet:overscroll-contain",
    "sheet:rounded-t-panel sheet:rounded-b-none sheet:border-x-0 sheet:border-b-0 sheet:scale-100! sheet:opacity-100!",
    "sheet:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
    "sheet:before:mx-auto sheet:before:mt-1 sheet:before:mb-3 sheet:before:block sheet:before:h-1 sheet:before:w-9 sheet:before:shrink-0 sheet:before:rounded-full sheet:before:bg-edge",
);

type Box = () => Element | null | undefined;

/**
 * Lines a popup up with the box people see, when what opens it is only a part of that box: a field drawn around its
 * input and its button, for one. Without it the popup goes by the part.
 */
export const boxAnchor = (box: Box) => ({
    getBoundingClientRect: () => box()?.getBoundingClientRect() ?? new DOMRect(),
});

/** Under a bar of controls rather than over its edge: from the control sideways, or from the bar's end at either end of it. */
export const barAnchor = (control: Box) => ({
    getBoundingClientRect: () => {
        const own = control();
        const bar = own?.closest("[role=toolbar]");
        if (!own || !bar) return own?.getBoundingClientRect() ?? new DOMRect();
        const [a, b] = [own.getBoundingClientRect(), bar.getBoundingClientRect()];
        const controls = bar.querySelectorAll("button");
        const left = controls[0] === own ? b.left : a.left;
        const right = controls[controls.length - 1] === own ? b.right : a.right;
        return new DOMRect(left, b.top, right - left, b.height);
    },
});
