import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import {
    COMPANY_FACTS,
    COMPANY_FACT_MAX,
    GOALS,
    INDUSTRIES,
    ORGANIZATION_NAME_MAX,
    PRESET_IDS,
    SOURCES,
    websiteOf,
    type CompanyFacts,
    type Goal,
    type Industry,
    type OnboardingInput,
    type PresetId,
    type Source,
} from "@ouvrage/shared";
import { ChoiceCheckbox, ChoiceCheckboxGroup, ChoiceRadio, ChoiceRadioGroup } from "@ouvrage/ui/choice";
import { cn } from "@ouvrage/ui/cn";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { FormError } from "@/components/common/form-error";
import { authClient, unwrap } from "@/libs/auth-client";
import { useTRPC } from "@/trpc";
import { GOAL_ICONS, INDUSTRY_ICONS, SOURCE_ICONS } from "./choice-icons";
import { leavePage, StaggeredPage } from "@/components/common/page-motion";
import { PresetPreview } from "./preset-preview";
import { ReviewStep, type Fact } from "./review-step";
import { StepActions, StepSubmit } from "./step-actions";
import { StepHeader } from "./step-header";
import { useResearch } from "./use-research";
import { WebsiteStep } from "./website-step";

export const STEPS = [
    "website",
    "workspace",
    "industry",
    "goal",
    "standards",
    "source",
    "role",
    "review",
] as const;
export type Step = (typeof STEPS)[number];
/** With a website, the name and the industries are only asked for if it didn't say. */
const WITH_WEBSITE: Step[] = [
    "website",
    "goal",
    "standards",
    "source",
    "role",
    "workspace",
    "industry",
    "review",
];

type Answers = {
    website: string;
    /** Null until it is typed: what the website says stands. So do the others that can be null. */
    name: string | null;
    industries: Industry[] | null;
    about: string | null;
    /** Those corrected; an empty one is left out. */
    facts: CompanyFacts;
    /** Tired of waiting for the website. */
    byHand: boolean;
    goal: Goal | null;
    preset: PresetId | null;
    source: Source | null;
    jobTitle: string;
};

const EMPTY: Answers = {
    website: "",
    name: null,
    industries: null,
    about: null,
    facts: {},
    byHand: false,
    goal: null,
    preset: null,
    source: null,
    jobTitle: "",
};

/** The answers, completed by what the website says. */
type Known = Answers & { name: string; industries: Industry[]; about: string };

function toInput(known: Known, about: OnboardingInput["about"]): OnboardingInput {
    return {
        name: known.name.trim(),
        jobTitle: known.jobTitle.trim(),
        profile: {
            industries: known.industries,
            goal: known.goal!,
            source: known.source,
            standards: known.preset ? "builtin" : "custom",
            preset: known.preset,
        },
        about,
    };
}

/**
 * Company onboarding: one question per screen. The agent reads the company's website meanwhile, so that only what it
 * can't say is asked; the last step shows everything and creates the workspace. Nothing is saved before that, so a
 * reload starts over whatever `step` the URL asks for.
 */
export function OnboardingFlow({
    step: requested = "website",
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
    const website = websiteOf(answers.website);
    const research = useResearch(website);
    const reading = research.status === "reading" && !answers.byHand;
    const found = answers.byHand ? null : research.company;
    const known: Known = {
        ...answers,
        name: answers.name ?? found?.name ?? research.site?.name ?? "",
        industries: answers.industries ?? found?.industries ?? [],
        about: answers.about ?? found?.markdown ?? "",
        facts: { ...found?.facts, ...answers.facts },
    };
    const missing: Partial<Record<Step, boolean>> = {
        workspace: !known.name.trim() && !reading,
        industry: !known.industries.length && !reading,
        goal: !answers.goal,
        role: !answers.jobTitle.trim(),
    };
    const order: readonly Step[] = website ? WITH_WEBSITE : STEPS;
    /** Whether the way from one step to the next passes by this one. */
    const asked = (step: Step) =>
        !website || (step !== "workspace" && step !== "industry") || missing[step] === true;
    const requestedIndex = order.indexOf(requested);
    const blocked = order.findIndex((step) => missing[step]);
    const target = blocked >= 0 && blocked < requestedIndex ? order[blocked]! : requested;
    /** Set while one answer is changed from the review: the way on leads back there. */
    const [correcting, setCorrecting] = useState(false);
    /** Trails `target` while the page of the step before fades out. */
    const [step, setStep] = useState(target);
    const index = order.indexOf(step);
    const set = (patch: Partial<Answers>) => {
        if (create.isError) create.reset();
        setAnswers({ ...answers, ...patch });
    };
    const go = (to: Step | undefined) => {
        if (correcting) setCorrecting(false);
        if (to) onStep(correcting ? "review" : to);
    };
    const next = () => go(order.slice(index + 1).find(asked));
    const before = order.slice(0, index).findLast(asked);
    const back = before && (() => go(before));
    const correct = (step: Step) => {
        setCorrecting(true);
        onStep(step);
    };

    const showTarget = useEffectEvent(() => {
        flushSync(() => setStep(target));
        // The pressed button is gone: keyboard and screen reader users go on from the new title.
        page.current?.scrollIntoView();
        page.current?.querySelector("h1")?.focus({ preventScroll: true });
    });
    // Otherwise the flow would jump ahead as soon as the missing answers are typed.
    const redirect = useEffectEvent(() => onStep(target, { replace: true }));
    useEffect(() => {
        if (requested !== target) redirect();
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
        if (step === "review") return create.mutate(toInput(known, aboutNote()));
        if (step === "website" && website) research.start(website);
        next();
    }

    const titleId = `onboarding-${step}`;
    const industries = known.industries.map((industry) => t(`industries.${industry}`)).join(", ");
    const preset = t(answers.preset ? `presets.${answers.preset}.name` : "onboarding.standards.fromScratch");
    const facts: Fact[] = [
        {
            name: t("onboarding.workspace.name"),
            value: reading ? "" : known.name,
            max: ORGANIZATION_NAME_MAX,
            onEdit: (name) => name && set({ name }),
        },
        { name: t("onboarding.industry.label"), value: industries, onChange: () => correct("industry") },
        ...COMPANY_FACTS.flatMap((fact) =>
            known.facts[fact]
                ? {
                      name: t(`onboarding.facts.${fact}`),
                      value: known.facts[fact],
                      max: COMPANY_FACT_MAX,
                      onEdit: (value: string) => set({ facts: { ...answers.facts, [fact]: value } }),
                  }
                : [],
        ),
        ...(website
            ? [
                  {
                      name: t("onboarding.website.label"),
                      value: website.replace(/^https?:\/\/|\/$/g, ""),
                      onChange: () => correct("website"),
                  },
              ]
            : []),
        {
            name: t("onboarding.goal.label"),
            value: answers.goal ? t(`goals.${answers.goal}`) : "",
            onChange: () => correct("goal"),
        },
        { name: t("onboarding.review.preset"), value: preset, onChange: () => correct("standards") },
    ];
    /** The first note of the company's knowledge base: its answers, then what its website says. */
    const aboutNote = () => {
        const list = facts.map(({ name, value }) => `- **${name}**: ${value}`).join("\n");
        return {
            title: t("onboarding.review.noteTitle", { name: known.name.trim() }),
            markdown: [list, known.about.trim()].filter(Boolean).join("\n\n"),
        };
    };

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
                className={cn(
                    "flex w-full flex-col gap-8 short:gap-6",
                    step === "review" ? "max-w-240" : "max-w-150",
                )}
                aria-labelledby={titleId}
            >
                {step === "website" ? (
                    <WebsiteStep
                        titleId={titleId}
                        value={answers.website}
                        // Another company's website: what was corrected from the one before goes with it.
                        onValueChange={(website) =>
                            set({
                                website,
                                name: null,
                                industries: null,
                                about: null,
                                facts: {},
                                byHand: false,
                            })
                        }
                    />
                ) : step === "review" ? (
                    <ReviewStep
                        titleId={titleId}
                        facts={facts}
                        about={known.about}
                        onAboutChange={(about) => set({ about })}
                        reading={
                            reading ? { website: website!, site: research.site, pages: research.pages } : null
                        }
                        onStopWaiting={() => set({ byHand: true })}
                    />
                ) : (
                    <StepBody
                        step={step}
                        titleId={titleId}
                        known={known}
                        unread={website !== null && missing[step] === true}
                        set={set}
                    />
                )}
                <FormError error={create.error} />
                <StepActions
                    onBack={back}
                    onSkip={
                        step === "source"
                            ? () => {
                                  set({ source: null });
                                  next();
                              }
                            : step === "website"
                              ? () => {
                                    set({ website: "" });
                                    onStep("workspace");
                                }
                              : undefined
                    }
                >
                    <StepSubmit disabled={create.isPending || (step === "review" && reading)}>
                        {step === "review" ? t("onboarding.review.submit") : t("common.continue")}
                    </StepSubmit>
                </StepActions>
            </form>
        </StaggeredPage>
    );
}

function StepBody({
    step,
    titleId,
    known: answers,
    unread,
    set,
}: {
    step: Exclude<Step, "standards" | "website" | "review">;
    titleId: string;
    known: Known;
    /** The website was to say it, and didn't. */
    unread: boolean;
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
                        lede={t(unread ? "onboarding.workspace.unread" : "onboarding.workspace.lede")}
                    />
                    <Field
                        data-enter
                        name="name"
                        check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                    >
                        <FieldLabel>{t("onboarding.workspace.name")}</FieldLabel>
                        <Input
                            required
                            maxLength={ORGANIZATION_NAME_MAX}
                            autoComplete="organization"
                            placeholder={t("onboarding.workspace.namePlaceholder")}
                            value={answers.name}
                            onValueChange={(name) => set({ name })}
                        />
                        <FieldError />
                    </Field>
                </>
            );
        case "industry":
            return (
                <>
                    <StepHeader
                        id={titleId}
                        icon="factory"
                        title={t("onboarding.industry.title")}
                        lede={unread ? t("onboarding.industry.unread") : undefined}
                    />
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
