import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import {
    GOALS,
    INDUSTRIES,
    PRESET_IDS,
    SOURCES,
    TEAM_SIZES,
    type Goal,
    type Industry,
    type OnboardingInput,
    type PresetId,
    type Source,
    type TeamSize,
} from "@ouvrage/shared";
import { ChoiceCheckbox, ChoiceCheckboxGroup, ChoiceRadio, ChoiceRadioGroup } from "@ouvrage/ui/choice";
import { cn } from "@ouvrage/ui/cn";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { FormError } from "@/components/common/form-error";
import { authClient, unwrap } from "@/libs/auth-client";
import { useTRPC } from "@/trpc";
import { GOAL_ICONS, INDUSTRY_ICONS, SOURCE_ICONS, TEAM_SIZE_ICONS } from "./choice-icons";
import { leavePage, StaggeredPage } from "@/components/common/page-motion";
import { PresetPreview } from "./preset-preview";
import { StepActions, StepSubmit } from "./step-actions";
import { StepHeader } from "./step-header";

export const STEPS = ["workspace", "industry", "goal", "standards", "source", "role"] as const;
export type Step = (typeof STEPS)[number];

type Answers = {
    name: string;
    teamSize: TeamSize | null;
    industries: Industry[];
    goal: Goal | null;
    preset: PresetId | null;
    source: Source | null;
    jobTitle: string;
};

const EMPTY: Answers = {
    name: "",
    teamSize: null,
    industries: [],
    goal: null,
    preset: null,
    source: null,
    jobTitle: "",
};

function toInput(answers: Answers): OnboardingInput {
    return {
        name: answers.name.trim(),
        jobTitle: answers.jobTitle.trim(),
        profile: {
            industries: answers.industries,
            teamSize: answers.teamSize!,
            goal: answers.goal!,
            source: answers.source,
            standards: answers.preset ? "builtin" : "custom",
            preset: answers.preset,
        },
    };
}

/** The first step still missing a required answer: no later one can be shown. */
function furthestStep(answers: Answers) {
    if (!answers.name.trim() || !answers.teamSize) return STEPS.indexOf("workspace");
    if (!answers.industries.length) return STEPS.indexOf("industry");
    if (!answers.goal) return STEPS.indexOf("goal");
    return STEPS.length - 1;
}

/**
 * Company onboarding: one question per screen, the workspace created on the role step's Submit.
 * Nothing is saved before that, so a reload starts over whatever `step` the URL asks for.
 */
export function OnboardingFlow({
    step: requested = "workspace",
    onStep,
    onCreated,
}: {
    step?: Step;
    /** `replace` when the requested step can't be shown yet and this one takes its place. */
    onStep: (step: Step, options?: { replace: boolean }) => void;
    onCreated: () => Promise<void> | void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [answers, setAnswers] = useState<Answers>(EMPTY);
    const page = useRef<HTMLDivElement>(null);
    const target = STEPS[Math.min(STEPS.indexOf(requested), furthestStep(answers))]!;
    /** Trails `target` while the page of the step before fades out. */
    const [step, setStep] = useState(target);
    const index = STEPS.indexOf(step);
    const set = (patch: Partial<Answers>) => {
        if (create.isError) create.reset();
        setAnswers({ ...answers, ...patch });
    };
    const next = () => onStep(STEPS[index + 1]!);

    const showTarget = useEffectEvent(() => {
        flushSync(() => setStep(target));
        // The pressed button is gone: keyboard and screen reader users go on from the new title.
        page.current?.scrollIntoView();
        page.current?.querySelector("h1")?.focus({ preventScroll: true });
    });
    // Otherwise the flow would jump ahead as soon as the missing answers are typed.
    const correct = useEffectEvent(() => onStep(target, { replace: true }));
    useEffect(() => {
        if (requested !== target) correct();
    }, [requested, target]);

    const leaving = step !== target;
    useEffect(() => {
        if (!leaving) return;
        const leave = leavePage(page.current!);
        leave.finished.then(
            () => showTarget(),
            () => {},
        );
        return leave.cancel;
    }, [leaving]);

    const create = useMutation(
        trpc.organizations.create.mutationOptions({
            onSuccess: async ({ id }) => {
                await unwrap(authClient.organization.setActive({ organizationId: id }));
                await queryClient.invalidateQueries();
                await leavePage(page.current!).finished;
                await onCreated();
            },
        }),
    );

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (step === "role") return create.mutate(toInput(answers));
        next();
    }

    const titleId = `onboarding-${step}`;
    const back = index > 0 ? () => onStep(STEPS[index - 1]!) : undefined;

    if (step === "standards") {
        return (
            <StaggeredPage key={step} ref={page}>
                <StandardsStep
                    titleId={titleId}
                    answers={answers}
                    onChoose={(preset) => {
                        set({ preset });
                        next();
                    }}
                    onBack={back}
                />
            </StaggeredPage>
        );
    }

    return (
        <StaggeredPage key={step} ref={page}>
            <form
                onSubmit={submit}
                className="flex w-full max-w-150 flex-col gap-8 short:gap-6"
                aria-labelledby={titleId}
            >
                <StepBody step={step} titleId={titleId} answers={answers} set={set} />
                <FormError error={create.error} />
                <StepActions
                    onBack={back}
                    onSkip={
                        step === "source"
                            ? () => {
                                  set({ source: null });
                                  next();
                              }
                            : undefined
                    }
                >
                    <StepSubmit disabled={create.isPending}>
                        {step === "role" ? t("onboarding.role.submit") : t("common.continue")}
                    </StepSubmit>
                </StepActions>
            </form>
        </StaggeredPage>
    );
}

function StepBody({
    step,
    titleId,
    answers,
    set,
}: {
    step: Exclude<Step, "standards">;
    titleId: string;
    answers: Answers;
    set: (patch: Partial<Answers>) => void;
}): ReactNode {
    const { t } = useTranslation();
    switch (step) {
        case "workspace":
            return (
                <>
                    <StepHeader
                        id={titleId}
                        icon="office"
                        title={t("onboarding.workspace.title")}
                        lede={t("onboarding.workspace.lede")}
                    />
                    <Field
                        data-enter
                        name="name"
                        check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                    >
                        <FieldLabel>{t("onboarding.workspace.name")}</FieldLabel>
                        <Input
                            required
                            maxLength={120}
                            autoComplete="organization"
                            placeholder={t("onboarding.workspace.namePlaceholder")}
                            value={answers.name}
                            onValueChange={(name) => set({ name })}
                        />
                        <FieldError />
                    </Field>
                    <Field name="teamSize">
                        <FieldLabel data-enter>{t("onboarding.workspace.size")}</FieldLabel>
                        <ChoiceRadioGroup
                            data-enter-each
                            required
                            className="grid grid-cols-1 sm:grid-cols-3"
                            value={answers.teamSize}
                            onValueChange={(teamSize) => set({ teamSize: teamSize as TeamSize })}
                        >
                            {TEAM_SIZES.map((size) => (
                                <ChoiceRadio key={size} value={size} icon={TEAM_SIZE_ICONS[size]}>
                                    {t(`teamSizes.${size}`)}
                                </ChoiceRadio>
                            ))}
                        </ChoiceRadioGroup>
                        <FieldError />
                    </Field>
                </>
            );
        case "industry":
            return (
                <>
                    <StepHeader id={titleId} icon="factory" title={t("onboarding.industry.title")} />
                    <Field name="industries">
                        <FieldLabel className="sr-only">{t("onboarding.industry.label")}</FieldLabel>
                        <ChoiceCheckboxGroup
                            data-enter-each
                            required
                            className="grid grid-cols-1 short:gap-y-2 sm:grid-cols-2"
                            value={answers.industries}
                            onValueChange={(industries) => set({ industries: industries as Industry[] })}
                        >
                            {INDUSTRIES.map((industry) => (
                                <ChoiceCheckbox
                                    key={industry}
                                    value={industry}
                                    icon={INDUSTRY_ICONS[industry]}
                                >
                                    {t(`industries.${industry}`)}
                                </ChoiceCheckbox>
                            ))}
                        </ChoiceCheckboxGroup>
                        <FieldError />
                    </Field>
                </>
            );
        case "goal":
            return (
                <>
                    <StepHeader id={titleId} icon="target" title={t("onboarding.goal.title")} />
                    <Field name="goal">
                        <FieldLabel className="sr-only">{t("onboarding.goal.label")}</FieldLabel>
                        <ChoiceRadioGroup
                            data-enter-each
                            required
                            className="grid grid-cols-1 short:gap-y-2 sm:grid-cols-2"
                            value={answers.goal}
                            onValueChange={(goal) => set({ goal: goal as Goal })}
                        >
                            {GOALS.map((goal) => (
                                <ChoiceRadio key={goal} value={goal} icon={GOAL_ICONS[goal]}>
                                    {t(`goals.${goal}`)}
                                </ChoiceRadio>
                            ))}
                        </ChoiceRadioGroup>
                        <FieldError />
                    </Field>
                </>
            );
        case "source":
            return (
                <>
                    <StepHeader id={titleId} icon="megaphone" title={t("onboarding.source.title")} />
                    <Field name="source">
                        <FieldLabel className="sr-only">{t("onboarding.source.label")}</FieldLabel>
                        <ChoiceRadioGroup
                            data-enter-each
                            required
                            className="grid grid-cols-1 short:gap-y-2 sm:grid-cols-2"
                            value={answers.source}
                            onValueChange={(source) => set({ source: source as Source })}
                        >
                            {SOURCES.map((source) => (
                                <ChoiceRadio key={source} value={source} icon={SOURCE_ICONS[source]}>
                                    {t(`sources.${source}`)}
                                </ChoiceRadio>
                            ))}
                        </ChoiceRadioGroup>
                        <FieldError />
                    </Field>
                </>
            );
        case "role":
            return (
                <>
                    <StepHeader id={titleId} icon="briefcase" title={t("onboarding.role.title")} />
                    <Field
                        data-enter
                        name="jobTitle"
                        check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                    >
                        <FieldLabel>{t("onboarding.role.label")}</FieldLabel>
                        <Input
                            required
                            maxLength={120}
                            autoComplete="organization-title"
                            placeholder={t("onboarding.role.placeholder")}
                            value={answers.jobTitle}
                            onValueChange={(jobTitle) => set({ jobTitle })}
                        />
                        <FieldError />
                    </Field>
                </>
            );
    }
}

/** Pressing a card, or starting from scratch, answers the question and moves on. */
function StandardsStep({
    titleId,
    answers,
    onChoose,
    onBack,
}: {
    titleId: string;
    answers: Answers;
    onChoose: (preset: PresetId | null) => void;
    onBack?: () => void;
}) {
    const { t } = useTranslation();
    return (
        <section aria-labelledby={titleId} className="flex w-full max-w-273 flex-col gap-8 short:gap-6">
            <StepHeader id={titleId} icon="rulebook" title={t("onboarding.standards.title")} />
            <div data-enter-each className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {PRESET_IDS.map((preset) => (
                    <BaseButton
                        key={preset}
                        aria-label={t(`presets.${preset}.name`)}
                        aria-pressed={answers.preset === preset}
                        onClick={() => onChoose(preset)}
                        className={cn(
                            "flex flex-col gap-3 rounded-panel border border-line bg-surface p-4 text-start outline-none transition-colors",
                            "hover:border-brand focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                            "aria-pressed:border-link",
                        )}
                    >
                        <PresetPreview preset={preset} />
                        <span className="flex flex-col gap-1.75">
                            <span className="font-display text-label font-semibold text-ink">
                                {t(`presets.${preset}.name`)}
                            </span>
                            <span className="font-display text-help font-medium text-muted">
                                {t(`presets.${preset}.description`)}
                            </span>
                        </span>
                    </BaseButton>
                ))}
            </div>
            <StepActions onBack={onBack}>
                <p className="flex items-center gap-2 font-display text-help font-medium text-muted">
                    {t("onboarding.standards.or")}
                    <BaseButton
                        onClick={() => onChoose(null)}
                        className="rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {t("onboarding.standards.fromScratch")}
                    </BaseButton>
                </p>
            </StepActions>
        </section>
    );
}
