import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/** What the last pointer press landed on, until a key is used. Safari doesn't focus a pressed button. */
let pressed: Element | null = null;
if (typeof document !== "undefined") {
    document.addEventListener("pointerdown", (event) => (pressed = event.target as Element), true);
    document.addEventListener("keydown", () => (pressed = null), true);
}

const PROBLEMS = [
    "valueMissing",
    "customError",
    "typeMismatch",
    "patternMismatch",
    "tooShort",
    "tooLong",
    "rangeUnderflow",
    "rangeOverflow",
    "stepMismatch",
    "badInput",
] as const;

export type Problem = (typeof PROBLEMS)[number];

const problemIn = (root: Element) => {
    const control = root.querySelector<HTMLInputElement>(":invalid");
    return (control && PROBLEMS.find((name) => control.validity[name])) ?? null;
};

/**
 * When a field shows its error: once focus leaves it or a submit finds it invalid, until its next
 * input. Give the returned ref to the element holding the control.
 */
export function useFieldValidation({
    check,
    dependsOn,
}: {
    check?: (value: string) => string | undefined;
    dependsOn?: unknown;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [problem, setProblem] = useState<Problem | null>(null);
    const [dependency, setDependency] = useState(dependsOn);
    if (dependency !== dependsOn) {
        setDependency(dependsOn);
        setProblem(null);
    }

    const applyCheck = useEffectEvent(() => {
        const control = ref.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
        control?.setCustomValidity(check?.(control.value) ?? "");
    });
    // Runs on every render: a controlled value, like a radio group's, changes without an input event.
    useLayoutEffect(() => {
        applyCheck();
        if (problem && !problemIn(ref.current!)) setProblem(null);
    });

    useEffect(() => {
        const root = ref.current!;
        const form = root.closest("form");
        const listening = new AbortController();
        const { signal } = listening;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const validate = () => {
            // Focus is still here when only the window lost it, and in the field's own popup while that is open.
            if (root.contains(document.activeElement) || root.querySelector('[aria-expanded="true"]')) return;
            // Not `checkValidity()`: its `invalid` event makes ui-sdk pull focus back here.
            setProblem(problemIn(root));
        };
        const validateSoon = () => {
            clearTimeout(timer);
            timer = setTimeout(validate);
        };
        const hide = () => {
            applyCheck();
            setProblem(null);
        };

        root.addEventListener(
            "focusout",
            () => {
                if (!pressed) return validateSoon();
                // A button outside the fields either submits, which validates, or leaves the form.
                if (pressed.closest("button, a") && !pressed.closest('[data-slot="field"]')) return;
                // An error appearing mid-press would move what is being clicked.
                document.addEventListener("click", validateSoon, { once: true, capture: true, signal });
            },
            { signal },
        );
        // After React's own listener: rendering before it puts a controlled value back over what was just typed.
        document.addEventListener("input", (event) => root.contains(event.target as Node) && hide(), {
            signal,
        });
        // ui-sdk ignores `invalid` events while the field hides its error, so this has to run before its listener.
        window.addEventListener(
            "invalid",
            (event) => {
                if (root.contains(event.target as Node)) flushSync(() => setProblem(problemIn(root)));
            },
            { capture: true, signal },
        );
        form?.addEventListener("reset", () => setProblem(null), { signal });
        return () => {
            listening.abort();
            clearTimeout(timer);
        };
    }, []);

    return { ref, problem };
}
