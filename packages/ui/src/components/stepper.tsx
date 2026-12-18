import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "../libs/cn";

/** The steps of a form as equal bars over their names; pressing one asks to go to it. */
export function Stepper({
    steps,
    current,
    onStepSelect,
    className,
    "aria-label": label,
}: {
    steps: string[];
    /** Index of the step on screen. */
    current: number;
    onStepSelect: (index: number) => void;
    className?: string;
    "aria-label": string;
}) {
    return (
        <ol aria-label={label} className={cn("flex gap-2", className)}>
            {steps.map((step, index) => (
                <li
                    key={step}
                    aria-current={index === current ? "step" : undefined}
                    className="group/step flex min-w-0 flex-1"
                >
                    <BaseButton
                        onClick={() => onStepSelect(index)}
                        className="group flex min-w-0 flex-1 flex-col gap-2 rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-surface"
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                "h-1.5 rounded-xs bg-hover transition-colors group-hover:bg-brand",
                                index < current && "bg-brand",
                                index === current && "bg-ink group-hover:bg-ink",
                            )}
                        />
                        <span
                            className={cn(
                                "truncate font-display text-sm font-medium text-muted transition-colors group-hover:text-ink",
                                index === current && "font-semibold text-ink",
                            )}
                        >
                            {step}
                        </span>
                    </BaseButton>
                </li>
            ))}
        </ol>
    );
}
