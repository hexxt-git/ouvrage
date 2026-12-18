import type { ComponentProps, ReactNode } from "react";
import { Checkbox, CheckboxGroup as BaseCheckboxGroup } from "@ui-sdk/react/checkbox";
import { Radio, RadioGroup as BaseRadioGroup } from "@ui-sdk/react/radio";
import { cn } from "../libs/cn";
import { Icon, type IconName } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

const groupClass = "flex flex-wrap gap-3";

/** A row of choice cards picking one value; name it with a Field or `aria-label`. */
export function ChoiceRadioGroup({ className, ...props }: WithClass<ComponentProps<typeof BaseRadioGroup>>) {
    return <BaseRadioGroup className={cn(groupClass, className)} {...props} />;
}

/** A row of choice cards picking several values; name it with a Field or `aria-label`. */
export function ChoiceCheckboxGroup({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseCheckboxGroup>>) {
    return <BaseCheckboxGroup className={cn(groupClass, className)} {...props} />;
}

const cardClass = cn(
    "group/choice flex h-12 min-w-39.25 cursor-pointer items-center gap-2 rounded-button border border-edge bg-surface px-4",
    "shadow-[0_1px_0_0] shadow-brand transition-colors hover:bg-raised",
    "has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-surface",
    "has-data-disabled:cursor-not-allowed has-data-disabled:opacity-60",
);

const dotClass = cn(
    "size-3 shrink-0 border-2 border-muted/50 bg-clip-padding outline-none transition-colors data-checked:bg-link",
);

function CardBody({ icon, children }: { icon?: IconName; children: ReactNode }) {
    return (
        <>
            {icon && (
                <Icon
                    name={icon}
                    className="text-muted/50 transition-colors group-has-data-checked/choice:text-ink"
                />
            )}
            <span className="font-display text-help font-medium text-balance text-ink">{children}</span>
        </>
    );
}

/** One card: the whole card is the label, so a press anywhere on it chooses it. */
export function ChoiceRadio({
    value,
    icon,
    children,
    className,
    disabled,
}: {
    value: string;
    icon?: IconName;
    children: ReactNode;
    className?: string;
    disabled?: boolean;
}) {
    return (
        <label className={cn(cardClass, className)}>
            <Radio value={value} disabled={disabled} className={cn(dotClass, "rounded-full")} />
            <CardBody icon={icon}>{children}</CardBody>
        </label>
    );
}

export function ChoiceCheckbox({
    value,
    icon,
    children,
    className,
    disabled,
}: {
    value: string;
    icon?: IconName;
    children: ReactNode;
    className?: string;
    disabled?: boolean;
}) {
    return (
        <label className={cn(cardClass, className)}>
            <Checkbox value={value} disabled={disabled} className={cn(dotClass, "rounded-[3px]")} />
            <CardBody icon={icon}>{children}</CardBody>
        </label>
    );
}
