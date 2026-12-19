import {
    Toast,
    ToastAction,
    ToastClose,
    ToastDescription,
    ToastRegion,
    ToastTitle,
    toast,
} from "@ui-sdk/react/toast";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

/** Call `toast.success(…)` or `toast.error(…)` from anywhere; `Toaster` shows it. */
export { toast };

/** A full-height block at the end of the slab. */
const blockClass = cn(
    "flex shrink-0 cursor-pointer items-center justify-center self-stretch border-s border-current/20 text-button font-semibold",
    "outline-none transition-colors hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset",
    "data-pending:cursor-progress data-pending:opacity-60",
);

/**
 * Where toasts appear, once per app: a stack in the bottom corner that opens while the pointer or focus
 * is in it. The labels are for screen readers.
 */
export function Toaster({ label, closeLabel }: { label: string; closeLabel: string }) {
    return (
        <ToastRegion
            aria-label={label}
            className={cn(
                "m-5 h-(--toast-front-height) w-[min(27rem,calc(100vw-2.5rem))] max-md:m-3 max-md:w-[calc(100vw-1.5rem)]",
                "data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*0.5rem)]",
            )}
        >
            {(item) => (
                <Toast
                    className={cn(
                        "absolute inset-x-0 bottom-0 z-[calc(100-var(--toast-index))] flex min-h-16 items-center overflow-hidden select-none",
                        "rounded-button border border-surface bg-ground font-display text-ink dark:border-edge",
                        "data-[type=error]:bg-danger data-[type=error]:text-danger-ink",
                        "h-(--toast-height) not-data-front:not-data-expanded:h-(--toast-front-height)",
                        "[--y:calc(var(--toast-index)*-0.5rem)] data-expanded:[--y:calc(-1*(var(--toast-offset)+var(--toast-index)*0.5rem))]",
                        "translate-x-(--toast-swipe-x,0px) translate-y-[calc(var(--y)+var(--toast-swipe-y,0px))]",
                        "scale-[calc(1-var(--toast-index)*0.04)] data-expanded:scale-100",
                        "transition-[translate,scale,opacity,height] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] data-swiping:transition-none motion-reduce:transition-opacity",
                        "data-starting-style:opacity-0 data-starting-style:transition-none data-starting-style:data-front:[--y:100%]",
                        "data-ending-style:opacity-0",
                    )}
                >
                    <span className="flex min-w-0 flex-1 items-center gap-3.5 px-5 py-3.5">
                        {item.type === "success" && <Icon name="check" className="size-6" />}
                        {item.type === "error" && <Icon name="info" className="size-6" />}
                        <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                            <ToastTitle className="text-nav font-semibold" />
                            {item.description && (
                                <ToastDescription className="text-sm font-medium opacity-75" />
                            )}
                        </span>
                    </span>
                    {item.action && <ToastAction className={cn(blockClass, "px-5")} />}
                    <ToastClose aria-label={closeLabel} className={cn(blockClass, "w-14")}>
                        <Icon name="add" className="size-6 rotate-45" />
                    </ToastClose>
                </Toast>
            )}
        </ToastRegion>
    );
}
