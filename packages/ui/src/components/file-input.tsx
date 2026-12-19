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

/** The files chosen so far, in a line, each with a way to take it back. */
export function FileChips({ label, className }: { label: string; className?: string }) {
    return (
        <FileInputList aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
            <FileInputItem className="flex h-8 max-w-full items-center gap-1.5 rounded-button bg-band ps-2.5 font-display text-[13px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {({ file }) => (
                    <>
                        <Icon name="document-text" className="size-4 shrink-0 text-ink-soft" />
                        <span className="min-w-0 truncate">{file.name}</span>
                        <FileInputItemRemove className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-button text-muted hover:text-ink">
                            <Icon name="add" className="size-4 rotate-45" />
                        </FileInputItemRemove>
                    </>
                )}
            </FileInputItem>
        </FileInputList>
    );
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
