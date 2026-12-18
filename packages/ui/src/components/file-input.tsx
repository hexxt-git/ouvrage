import type { ComponentProps, ReactNode } from "react";
import {
    FileInput,
    FileInputDropzone,
    FileInputItem,
    FileInputItemRemove,
    FileInputList,
    FileInputTrigger as BaseFileInputTrigger,
} from "@ui-sdk/react/file-input";
import { cn } from "../libs/cn";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { Icon } from "./icon";

export { FileInput, FileInputDropzone };

export function FileInputTrigger({
    variant = "outline",
    size = "md",
    className,
    ...props
}: Omit<ComponentProps<typeof BaseFileInputTrigger>, "className"> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    className?: string;
}) {
    return <BaseFileInputTrigger className={buttonClass(variant, size, className)} {...props} />;
}

/** The files chosen so far, each with its size and a way to take it back. */
export function FileRows({
    label,
    size,
    className,
}: {
    label: string;
    /** A size in bytes, in words. */
    size: (bytes: number) => ReactNode;
    className?: string;
}) {
    return (
        <FileInputList aria-label={label} className={cn("flex flex-col gap-2", className)}>
            <FileInputItem className="flex h-12 items-center gap-3 rounded-button border border-edge ps-4 pe-1.5 font-display outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {({ file }) => (
                    <>
                        <Icon name="document-text" className="text-ink-soft" />
                        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                            {file.name}
                        </span>
                        <span className="text-sm font-medium text-muted tabular-nums">{size(file.size)}</span>
                        <FileInputItemRemove className="flex size-9 cursor-pointer items-center justify-center rounded-button text-muted hover:bg-hover hover:text-ink">
                            <Icon name="add" className="rotate-45" />
                        </FileInputItemRemove>
                    </>
                )}
            </FileInputItem>
        </FileInputList>
    );
}
