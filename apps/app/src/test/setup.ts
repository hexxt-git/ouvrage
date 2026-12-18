import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";
import "../i18n";

declare global {
    var __UI_SDK_STRICT__: boolean | undefined;
}
globalThis.__UI_SDK_STRICT__ = true;

// jsdom lacks these; ui-sdk's popups and focus handling call them.
HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {} }) as unknown as Animation;
globalThis.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView = function () {};
Element.prototype.scrollTo = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};
// Nothing has a size in jsdom: everything observed counts as in view.
globalThis.IntersectionObserver ??= class {
    constructor(private readonly callback: IntersectionObserverCallback) {}
    observe() {
        queueMicrotask(() =>
            this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never),
        );
    }
    unobserve() {}
    disconnect() {}
} as unknown as typeof IntersectionObserver;
document.head.append(
    Object.assign(document.createElement("style"), {
        textContent: "[popover] { display: block !important }",
    }),
);

// The default second runs out on a busy machine.
configure({ asyncUtilTimeout: 4000 });

afterEach(cleanup);
