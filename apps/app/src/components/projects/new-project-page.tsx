import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DOCUMENT_KINDS, PROJECT_BRIEF_MAX, PROJECT_NAME_MAX, type DocumentKind } from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { ChoiceCheckbox, ChoiceCheckboxGroup } from "@ouvrage/ui/choice";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Icon } from "@ouvrage/ui/icon";
import { Input, Textarea } from "@ouvrage/ui/input";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Stepper } from "@ouvrage/ui/stepper";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { Loading } from "@/components/common/loading";
import { FormError } from "@/components/common/form-error";
import { useTRPC } from "@/trpc";
import { KIND_ICONS } from "./kind-icons";
import { ProjectPreview } from "./project-preview";
import { useCreateProject } from "./use-projects";

export const PROJECT_STEPS = ["project", "documents", "team"] as const;
export type ProjectStep = (typeof PROJECT_STEPS)[number];

type Answers = { name: string; client: string; brief: string; kinds: DocumentKind[]; memberIds: string[] };
const EMPTY: Answers = { name: "", client: "", brief: "", kinds: [], memberIds: [] };

/**
 * A new project, one step at a time, beside a page that fills in with the answers. Nothing is saved before
 * the last step, so a reload starts over whatever `step` the URL asks for.
 */
export function NewProjectPage({
    me,
    step: requested = "project",
    onStep,
    onCreated,
}: {
    me: { id: string; name: string; email: string };
    step?: ProjectStep;
    onStep: (step: ProjectStep, options?: { replace: boolean }) => void;
    onCreated: (id: string) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: team, isError: teamFailed } = useQuery(trpc.organizations.team.queryOptions());
    const create = useCreateProject();
    const [answers, setAnswers] = useState(EMPTY);
    const form = useRef<HTMLFormElement>(null);
    const body = useRef<HTMLDivElement>(null);

    const named = answers.name.trim() !== "";
    const step = named ? requested : "project";
    const index = PROJECT_STEPS.indexOf(step);
    const next = PROJECT_STEPS[index + 1];
    const others = team?.members.filter(({ userId }) => userId !== me.id) ?? [];
    const set = (patch: Partial<Answers>) => {
        if (create.isError) create.reset();
        setAnswers({ ...answers, ...patch });
    };

    // Otherwise the page would jump ahead as soon as a name is typed.
    const correct = useEffectEvent(() => onStep(step, { replace: true }));
    useEffect(() => {
        if (requested !== step) correct();
    }, [requested, step]);

    const shown = useRef(step);
    useEffect(() => {
        if (shown.current === step) return;
        shown.current = step;
        body.current?.focus();
    }, [step]);

    function select(target: number) {
        if (target > 0 && !named) form.current?.requestSubmit();
        else onStep(PROJECT_STEPS[target]!);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (next) return onStep(next);
        create.mutate(answers, {
            onSuccess: ({ id, name }) => {
                toast.success(t("projects.created", { name }));
                onCreated(id);
            },
        });
    }

    return (
        <div className="-m-7 flex min-h-0 flex-1 flex-col">
            <header className="flex h-18 shrink-0 items-center justify-between gap-4 border-b border-table-line px-7">
                <div className="flex min-w-0 items-center gap-2 font-display text-nav font-medium text-muted">
                    <Link
                        to="/projects"
                        className="rounded-sm outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {t("projects.title")}
                    </Link>
                    <Icon name="chevron-down" className="-rotate-90 rtl:rotate-90" />
                    <h1 className="truncate font-semibold text-ink">{t("projects.new")}</h1>
                </div>
                <Link to="/projects" className={buttonClass("outline", "md")}>
                    {t("common.cancel")}
                </Link>
            </header>
            <div className="flex min-h-0 flex-1">
                <form
                    ref={form}
                    onSubmit={submit}
                    className="flex min-h-0 min-w-0 flex-1 flex-col border-table-line lg:w-115 lg:flex-none lg:border-e"
                >
                    <Stepper
                        aria-label={t("projects.steps.label")}
                        steps={PROJECT_STEPS.map((name) => t(`projects.steps.${name}`))}
                        current={index}
                        onStepSelect={select}
                        className="shrink-0 px-7 pt-6 pb-2"
                    />
                    <div
                        key={step}
                        ref={body}
                        tabIndex={-1}
                        role="group"
                        aria-labelledby="project-step"
                        className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-7 py-5 outline-none"
                    >
                        <div className="flex flex-col gap-1">
                            <h2
                                id="project-step"
                                className="font-display text-xl leading-7 font-bold tracking-[-0.01em] text-ink"
                            >
                                {t(`projects.titles.${step}`)}
                            </h2>
                            <p className="font-display text-sm font-medium text-pretty text-muted">
                                {t(`projects.ledes.${step}`)}
                            </p>
                        </div>
                        {step === "project" && (
                            <>
                                <Field
                                    name="name"
                                    check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                                >
                                    <FieldLabel>{t("projects.name")}</FieldLabel>
                                    <Input
                                        required
                                        maxLength={PROJECT_NAME_MAX}
                                        placeholder={t("projects.namePlaceholder")}
                                        value={answers.name}
                                        onValueChange={(name) => set({ name })}
                                    />
                                    <FieldError />
                                </Field>
                                <Field name="client">
                                    <FieldLabel>{t("projects.client")}</FieldLabel>
                                    <Input
                                        maxLength={PROJECT_NAME_MAX}
                                        placeholder={t("projects.clientPlaceholder")}
                                        value={answers.client}
                                        onValueChange={(client) => set({ client })}
                                    />
                                </Field>
                                <Field name="brief" className="max-h-90 min-h-40 flex-1">
                                    <FieldLabel>{t("projects.brief")}</FieldLabel>
                                    <Textarea
                                        maxLength={PROJECT_BRIEF_MAX}
                                        placeholder={t("projects.briefPlaceholder")}
                                        value={answers.brief}
                                        onValueChange={(brief) => set({ brief })}
                                        className="min-h-0 flex-1 resize-none text-base tracking-normal"
                                    />
                                </Field>
                            </>
                        )}
                        {step === "documents" && (
                            <ChoiceCheckboxGroup
                                aria-labelledby="project-step"
                                className="grid grid-cols-1 gap-2.5"
                                value={answers.kinds}
                                onValueChange={(kinds) =>
                                    set({ kinds: DOCUMENT_KINDS.filter((kind) => kinds.includes(kind)) })
                                }
                            >
                                {DOCUMENT_KINDS.map((kind) => (
                                    <ChoiceCheckbox key={kind} value={kind} icon={KIND_ICONS[kind]}>
                                        <span className="text-[15px] font-semibold tracking-normal">
                                            {t(`documentKinds.${kind}`)}
                                        </span>
                                    </ChoiceCheckbox>
                                ))}
                            </ChoiceCheckboxGroup>
                        )}
                        {step === "team" && (
                            <div className="flex flex-col gap-2.5">
                                <div className="flex h-16 shrink-0 items-center rounded-button bg-raised px-4">
                                    <PersonLine {...me} note={t("projects.you")} />
                                </div>
                                <ChoiceCheckboxGroup
                                    aria-labelledby="project-step"
                                    className="grid grid-cols-1 gap-2.5"
                                    value={answers.memberIds}
                                    onValueChange={(memberIds) => set({ memberIds })}
                                >
                                    {others.map(({ userId, name, email, jobTitle }) => (
                                        <ChoiceCheckbox key={userId} value={userId} className="h-16">
                                            <PersonLine name={name} email={email} note={jobTitle ?? email} />
                                        </ChoiceCheckbox>
                                    ))}
                                </ChoiceCheckboxGroup>
                                {!team && !teamFailed && (
                                    <Loading className="flex flex-col gap-2.5">
                                        {[1, 2, 3].map((row) => (
                                            <Skeleton key={row} className="h-16 rounded-button" />
                                        ))}
                                    </Loading>
                                )}
                                {teamFailed && (
                                    <p className="font-display text-sm font-medium text-muted">
                                        {t("team.failed")}
                                    </p>
                                )}
                                {team && !others.length && (
                                    <p className="font-display text-sm font-medium text-muted">
                                        {t("projects.alone")}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex shrink-0 flex-col gap-3 border-t border-table-line px-7 py-4">
                        <FormError error={create.error} />
                        <div className="grid grid-cols-2 gap-3">
                            {index > 0 && (
                                <Button
                                    variant="outline"
                                    size="lg"
                                    onClick={() => onStep(PROJECT_STEPS[index - 1]!)}
                                >
                                    {t("common.back")}
                                </Button>
                            )}
                            <Button
                                type="submit"
                                size="lg"
                                className="col-start-2 px-3"
                                disabled={create.isPending || create.isSuccess}
                            >
                                {next
                                    ? t("projects.next", { step: t(`projects.steps.${next}`) })
                                    : t("projects.create")}
                            </Button>
                        </div>
                    </div>
                </form>
                <ProjectPreview
                    name={answers.name.trim()}
                    client={answers.client.trim()}
                    brief={answers.brief.trim()}
                    kinds={answers.kinds}
                    people={[me, ...others.filter(({ userId }) => answers.memberIds.includes(userId))]}
                />
            </div>
        </div>
    );
}

function PersonLine({ name, email, note }: { name: string; email: string; note: string }) {
    return (
        <span className="flex min-w-0 items-center gap-3 font-display">
            <Avatar name={name} email={email} className="size-9 text-[11px]" />
            <span className="flex min-w-0 flex-col gap-0.5 tracking-normal">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink">{name}</span>
                <span className="truncate text-sm font-medium text-muted">{note}</span>
            </span>
        </span>
    );
}
