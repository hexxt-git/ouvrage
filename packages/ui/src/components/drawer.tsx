import type { ComponentProps } from "react";
import {
    Drawer,
    DrawerBackdrop as BaseBackdrop,
    DrawerContent as BaseContent,
    DrawerTitle,
    DrawerTrigger,
} from "@ui-sdk/react/drawer";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Drawer, DrawerTitle, DrawerTrigger };

/** The drawer fades it as it moves: no transition here. */
export function DrawerBackdrop({ className, ...props }: WithClass<ComponentProps<typeof BaseBackdrop>>) {
    return <BaseBackdrop className={cn("fixed inset-0 bg-black/40", className)} {...props} />;
}

/** A panel along the side of the window, which the drawer places and slides: leave its position and `translate` alone. */
export function DrawerContent({ className, ...props }: WithClass<ComponentProps<typeof BaseContent>>) {
    return (
        <BaseContent
            className={cn(
                "flex h-full w-[min(19rem,calc(100vw-3.5rem))] flex-col bg-ground text-ink outline-none",
                className,
            )}
            {...props}
        />
    );
}
