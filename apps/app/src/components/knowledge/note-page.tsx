import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { NOTE_MAX, READABLE_FILES, SOURCE_TITLE_MAX, type ProjectTag } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { FileInputTrigger, FileRows } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { RichText } from "@/components/common/rich-text/rich-text";
import { fileSize, fileTypes } from "@/components/interview/inputs/files-input";
import { unsent } from "@/libs/unsent";
import { useTRPC } from "@/trpc";
import { KnowledgeCrumbs } from "./knowledge-crumbs";
import { ProjectTagger } from "./project-tags";
import { SourceDrop } from "./source-parts";
import { useAdding } from "./use-adding";

type Draft = { title: string; markdown: string; projects?: ProjectTag[] };

/**
 * A sheet to write a note on and, for a new one, the files and projects that go with it beside it. What is typed is
 * kept in the browser until it is saved or given up, whichever way the page is left; chosen files are not.
 */
export function NotePage({
    note,
    project = null,
    draftKey = note ? `note:${note.id}` : "note",
    onDone,
}: {
    note?: Pick<Draft, "title" | "markdown"> & { id: string };
    /** What is added starts tagged with it. */
    project?: ProjectTag | null;
    /** What tells one person's new note from another's on the same browser. */
    draftKey?: string;
    /** Saved, or given up. */
    onDone: () => void;
}) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [draft, setDraft] = useState<Draft>(
        () => unsent.read<Draft>(draftKey) ?? { title: note?.title ?? "", markdown: note?.markdown ?? "" },
    );
    const [files, setFiles] = useState<File[]>([]);
    const [tried, setTried] = useState(false);
    const { add: addFiles } = useAdding();
    const projects = draft.projects ?? (project ? [project] : []);
    const projectIds = projects.map(({ id }) => id);
    const finish = () => {
        unsent.clear(draftKey);
        addFiles(files, projectIds);
        onDone();
    };
    const saved = async () => {
        await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
        toast.success(t(note ? "knowledge.noteSaved" : "knowledge.noteAdded"));
        finish();
    };
    const add = useMutation(trpc.knowledge.addNote.mutationOptions({ onSuccess: saved }));
    const save = useMutation(trpc.knowledge.update.mutationOptions({ onSuccess: saved }));
    const changed =
        draft.title !== (note?.title ?? "") || draft.markdown !== (note?.markdown ?? "") || files.length > 0;
    const blank = !draft.markdown.trim();
    /** Files can be added without a note, but not with half of one. */
    const withNote = !files.length || !blank || draft.title.trim() !== "";

    function change(patch: Partial<Draft>) {
        const next = { ...draft, ...patch };
        setDraft(next);
        unsent.write(draftKey, next);
        add.reset();
        save.reset();
    }
    function submit(event: FormEvent) {
        event.preventDefault();
        setTried(true);
        if (!withNote) return finish();
        if (blank) return;
        const { title, markdown } = draft;
        if (note) save.mutate({ id: note.id, title, markdown });
        else add.mutate({ projectIds, title, markdown });
    }
    const count = files.length;
    const submitLabel = note
        ? t("common.save")
        : !count
          ? t("knowledge.addNote")
          : t(withNote ? "knowledge.addBoth" : "knowledge.addFiles", { count });

    const form = (
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <KnowledgeCrumbs
                actions={
                    <div className="flex shrink-0 items-center gap-2.5">
                        <Button
                            variant="outline"
                            onClick={() => {
                                unsent.clear(draftKey);
                                onDone();
                            }}
                        >
                            {t(changed ? "knowledge.discard" : "common.cancel")}
                        </Button>
                        <Button type="submit" disabled={add.isPending || save.isPending}>
                            {submitLabel}
                        </Button>
                    </div>
                }
            >
                <h1 className="truncate">{note ? note.title : t("knowledge.addTitle")}</h1>
            </KnowledgeCrumbs>
            <div className="relative -mx-page -mb-page flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-y-auto">
                <div className="relative min-w-0 flex-1 max-lg:flex-none lg:overflow-y-auto">
                    <div className="mx-auto flex min-h-full w-full max-w-184 flex-col px-12 pt-9 pb-12 max-md:px-5 max-md:pt-6">
                        <Field
                            name="title"
                            className="gap-1"
                            check={(value) => (withNote && !value.trim() ? t("errors.blank") : undefined)}
                        >
                            <FieldLabel className="sr-only">{t("knowledge.noteTitle")}</FieldLabel>
                            <Input
                                required={withNote}
                                autoFocus={!note}
                                maxLength={SOURCE_TITLE_MAX}
                                value={draft.title}
                                placeholder={t("knowledge.noteTitle")}
                                onValueChange={(title) => change({ title })}
                                className="h-12 rounded-none border-0 bg-transparent px-0 text-[2rem] font-extrabold tracking-[-0.025em] focus-visible:ring-0"
                            />
                            <FieldError />
                        </Field>
                        <div className="mt-4 flex min-h-60 flex-1 flex-col gap-2">
                            {tried && withNote && blank && (
                                <p role="alert" className="font-display text-help font-medium text-danger">
                                    {t("errors.blank")}
                                </p>
                            )}
                            <RichText
                                page
                                bare
                                aria-label={t("knowledge.noteText")}
                                value={draft.markdown}
                                onValueChange={(markdown) => change({ markdown })}
                                placeholder={t("knowledge.noteTextPlaceholder")}
                                maxLength={NOTE_MAX}
                                autoFocus={Boolean(note)}
                                bar
                                className="flex-1"
                            />
                        </div>
                        <FormError error={add.error ?? save.error} />
                    </div>
                </div>
                {!note && (
                    <aside className="relative flex shrink-0 flex-col gap-8 border-table-line px-6 py-7 max-md:px-5 max-lg:border-t lg:w-88 lg:overflow-y-auto lg:border-s">
                        <Side title={t("knowledge.filesTitle")} hint={t("knowledge.filesHint")}>
                            {count > 0 && (
                                <FileRows
                                    label={t("knowledge.files")}
                                    size={(bytes) => fileSize(bytes, i18n.resolvedLanguage)}
                                />
                            )}
                            <FileInputTrigger
                                variant="ghost"
                                className="h-auto w-full flex-col gap-0.5 rounded-card border border-dashed border-graphite/35 bg-raised px-5 py-6 text-center tracking-normal whitespace-normal hover:border-graphite hover:bg-hover"
                            >
                                <Icon name="upload" className="mb-1.5 size-6 text-ink" />
                                <span className="text-[15px] leading-5.5 font-semibold text-ink">
                                    {t("knowledge.upload")}
                                </span>
                                <span className="text-[13px] leading-4.5 font-medium text-muted">
                                    {t("knowledge.uploadHint", { types: fileTypes(READABLE_FILES, t) })}
                                </span>
                            </FileInputTrigger>
                        </Side>
                        <Side title={t("projects.title")} hint={t("knowledge.tagBody")}>
                            <ProjectTagger
                                projects={projects}
                                onChange={(projects) => change({ projects })}
                            />
                        </Side>
                    </aside>
                )}
            </div>
        </form>
    );
    return note ? (
        form
    ) : (
        <SourceDrop
            hint={t("knowledge.dropHint")}
            files={files}
            onFiles={setFiles}
            className="flex min-h-0 flex-1 flex-col"
        >
            {form}
        </SourceDrop>
    );
}

function Side({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
    const id = useId();
    return (
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5 font-display">
                <h2 id={id} className="text-base leading-6 font-bold text-ink">
                    {title}
                </h2>
                <p className="text-sm font-medium text-pretty text-muted">{hint}</p>
            </div>
            {children}
        </section>
    );
}
