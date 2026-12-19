import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PROJECT_BRIEF_MAX, PROJECT_NAME_MAX, type ProjectDetails } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { Avatar } from "@ouvrage/ui/table";
import { Card } from "@/components/common/card";
import { FormError } from "@/components/common/form-error";
import { RichText } from "@/components/common/rich-text/rich-text";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { useTRPC } from "@/trpc";
import { partButtonClass, ProjectPeople } from "./project-people";
import { useProjectUpdate } from "./use-project-update";

/** What the project is about, whom it is for and who works on it, each changed where it is shown. */
export function ProjectAbout({ project }: { project: ProjectDetails }) {
    const { t } = useTranslation();
    const { client, brief, people, archivedAt } = project;
    return (
        <Card title={t("projects.about.title")}>
            <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto border-t border-table-line px-5.5 pt-4 pb-5">
                <EditablePart
                    project={project}
                    field="brief"
                    title={t("projects.about.brief")}
                    editLabel={t("projects.about.editBrief")}
                    input={(draft, onChange, labelledBy) => (
                        <RichText
                            autoFocus
                            labelledBy={labelledBy}
                            maxLength={PROJECT_BRIEF_MAX}
                            placeholder={t("projects.briefPlaceholder")}
                            value={draft}
                            onValueChange={onChange}
                            className="h-44"
                        />
                    )}
                >
                    {brief ? (
                        <div className="text-[15px] leading-6 text-pretty text-ink-soft">
                            <RichTextView markdown={brief} />
                        </div>
                    ) : (
                        <Nothing>{t("projects.about.noBrief")}</Nothing>
                    )}
                </EditablePart>
                <EditablePart
                    project={project}
                    field="client"
                    title={t("projects.about.client")}
                    editLabel={t("projects.about.editClient")}
                    input={(draft, onChange) => (
                        <Field name="client">
                            <FieldLabel className="sr-only">{t("projects.about.client")}</FieldLabel>
                            <Input
                                autoFocus
                                maxLength={PROJECT_NAME_MAX}
                                value={draft}
                                onValueChange={onChange}
                            />
                        </Field>
                    )}
                >
                    {client ? (
                        <p className="font-display text-[15px] leading-5 font-semibold text-ink">{client}</p>
                    ) : (
                        <Nothing>{t("projects.about.noClient")}</Nothing>
                    )}
                </EditablePart>
                <Part
                    title={t("projects.about.people")}
                    action={!archivedAt && <ProjectPeople project={project} />}
                >
                    <People people={people} />
                </Part>
            </div>
        </Card>
    );
}

const Nothing = ({ children }: { children: ReactNode }) => (
    <p className="font-display text-sm font-medium text-pretty text-muted">{children}</p>
);

function Part({
    id,
    title,
    action,
    children,
}: {
    id?: string;
    title: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="flex shrink-0 flex-col gap-2">
            <div className="flex min-h-5 items-center justify-between gap-3">
                <h3 id={id} className="font-display text-sm font-semibold text-muted">
                    {title}
                </h3>
                {action}
            </div>
            {children}
        </section>
    );
}

/** A part whose text gives way to a field while it is changed. */
function EditablePart({
    project,
    field,
    title,
    editLabel,
    input,
    children,
}: {
    project: ProjectDetails;
    field: "brief" | "client";
    title: string;
    editLabel: string;
    input: (draft: string, onChange: (draft: string) => void, labelledBy: string) => ReactNode;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    const id = useId();
    /** What is being typed; null while nothing is changed. */
    const [draft, setDraft] = useState<string | null>(null);
    const update = useProjectUpdate(project);
    function submit(event: FormEvent) {
        event.preventDefault();
        update.mutate({ [field]: draft! }, { onSuccess: () => setDraft(null) });
    }
    function change(next: string) {
        if (update.isError) update.reset();
        setDraft(next);
    }
    const edit = draft === null && !project.archivedAt && (
        <Button
            variant="ghost"
            aria-label={editLabel}
            className={partButtonClass}
            onClick={() => setDraft(project[field])}
        >
            {t("projects.about.edit")}
        </Button>
    );
    return (
        <Part id={id} title={title} action={edit}>
            {draft === null ? (
                children
            ) : (
                <form onSubmit={submit} className="flex flex-col gap-3">
                    {input(draft, change, id)}
                    <FormError error={update.error} />
                    <div className="grid grid-cols-2 gap-3">
                        <Button
                            variant="outline"
                            onClick={() => {
                                update.reset();
                                setDraft(null);
                            }}
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button type="submit" disabled={update.isPending}>
                            {t("common.save")}
                        </Button>
                    </div>
                </form>
            )}
        </Part>
    );
}

function People({ people }: Pick<ProjectDetails, "people">) {
    const trpc = useTRPC();
    const { data: team } = useQuery(trpc.organizations.team.queryOptions());
    const titles = new Map(team?.members.map(({ email, jobTitle }) => [email, jobTitle]));
    return (
        <ul className="flex flex-col gap-2.5 pt-1 font-display">
            {people.map(({ name, email }) => (
                <li key={email} className="flex min-w-0 items-center gap-3">
                    <Avatar name={name} email={email} className="size-8 text-[11px]" />
                    <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[15px] leading-5 font-semibold text-ink">{name}</span>
                        <span className="truncate text-sm leading-5 font-medium text-muted">
                            {team ? titles.get(email) || email : "\u00a0"}
                        </span>
                    </span>
                </li>
            ))}
        </ul>
    );
}
