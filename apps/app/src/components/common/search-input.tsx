import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";

/** A search field with its magnifier; `label` is its name and its placeholder. */
export function SearchInput({
    label,
    value,
    onValueChange,
    className,
    inputClassName,
}: {
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    className?: string;
    inputClassName?: string;
}) {
    return (
        <div className={cn("relative", className)}>
            <Icon
                name="search"
                className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted"
            />
            <Input
                type="search"
                aria-label={label}
                placeholder={label}
                value={value}
                onValueChange={onValueChange}
                className={cn("ps-11 text-sm", inputClassName)}
            />
        </div>
    );
}
