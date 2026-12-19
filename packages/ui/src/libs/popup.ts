/** How far every popup stands from what opened it, in pixels. The wrappers set it: call sites don't. */
export const POPUP_GAP = 6;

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
