import { useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { NOTE_MAX, SOURCE_TITLE_MAX, type ProjectTag } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { RichText } from "@/components/common/rich-text/rich-text";
import { unsent } from "@/libs/unsent";
import { useTRPC } from "@/trpc";
import { KnowledgeCrumbs } from "./knowledge-crumbs";
import { ProjectPicker, ProjectTags } from "./project-tags";

type Draft = { title: string; markdown: string; projects?: ProjectTag[] };

/**
 * Writes a note, or changes one. What is typed is kept in the browser until it is saved or given up, whichever way
 * the page is left.
 */
export function NotePage({
    note,
    project = null,
    draftKey = note ? `note:${note.id}` : "note",
    onDone,
}: {
    note?: Pick<Draft, "title" | "markdown"> & { id: string };
    /** A new note starts tagged with it. */
    project?: ProjectTag | null;
    /** What tells one person's new note from another's on the same browser. */
    draftKey?: string;
    /** Saved, with the note's id, or given up. */
    onDone: (id: string | null) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const textId = useId();
    const [draft, setDraft] = useState<Draft>(
        () => unsent.read<Draft>(draftKey) ?? { title: note?.title ?? "", markdown: note?.markdown ?? "" },
    );
    const [tried, setTried] = useState(false);
    const [tagging, setTagging] = useState(false);
    const projects = draft.projects ?? (project ? [project] : []);
    const done = async (id: string) => {
        unsent.clear(draftKey);
        await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
        toast.success(t(note ? "knowledge.noteSaved" : "knowledge.noteAdded"));
        onDone(id);
    };
    const add = useMutation(trpc.knowledge.addNote.mutationOptions({ onSuccess: ({ id }) => done(id) }));
    const save = useMutation(trpc.knowledge.update.mutationOptions({ onSuccess: (_, { id }) => done(id) }));
    const changed = draft.title !== (note?.title ?? "") || draft.markdown !== (note?.markdown ?? "");
    const blank = !draft.markdown.trim();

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
        if (blank) return;
        const { title, markdown } = draft;
        if (note) save.mutate({ id: note.id, title, markdown });
        else add.mutate({ projectIds: projects.map(({ id }) => id), title, markdown });
    }
    return (
        <>
            <KnowledgeCrumbs>
                <h1 className="truncate">{note ? note.title : t("knowledge.newNote")}</h1>
            </KnowledgeCrumbs>
            <form
                onSubmit={submit}
                className="mx-auto flex min-h-0 w-full max-w-[44rem] flex-1 flex-col gap-5"
            >
                <Field name="title" check={(value) => (value.trim() ? undefined : t("errors.blank"))}>
                    <FieldLabel>{t("knowledge.noteTitle")}</FieldLabel>
                    <Input
                        required
                        autoFocus={!note}
                        maxLength={SOURCE_TITLE_MAX}
                        value={draft.title}
                        placeholder={t("knowledge.noteTitlePlaceholder")}
                        onValueChange={(title) => change({ title })}
                    />
                    <FieldError />
                </Field>
                {!note && (
                    <div className="flex flex-wrap items-center gap-2">
                        <ProjectTags projects={projects} />
                        <Button variant="outline" onClick={() => setTagging(true)}>
                            {t("knowledge.tag")}
                        </Button>
                        {tagging && (
                            <ProjectPicker
                                chosen={projects}
                                open
                                onOpenChange={setTagging}
                                onSave={(projects) => {
                                    change({ projects });
                                    setTagging(false);
                                }}
                            />
                        )}
                    </div>
                )}
                <div className="flex min-h-40 flex-1 flex-col gap-2">
                    <span id={textId} className="font-display text-label font-semibold text-ink">
                        {t("knowledge.noteText")}
                    </span>
                    <RichText
                        labelledBy={textId}
                        value={draft.markdown}
                        onValueChange={(markdown) => change({ markdown })}
                        placeholder={t("knowledge.noteTextPlaceholder")}
                        maxLength={NOTE_MAX}
                        autoFocus={Boolean(note)}
                        className="min-h-0 flex-1"
                    />
                    {tried && blank && (
                        <p role="alert" className="font-display text-help font-medium text-danger">
                            {t("errors.blank")}
                        </p>
                    )}
                </div>
                <FormError error={add.error ?? save.error} />
                <div className="grid grid-cols-2 gap-3">
                    <Button
                        variant="outline"
                        size="lg"
                        onClick={() => {
                            unsent.clear(draftKey);
                            onDone(null);
                        }}
                    >
                        {t(changed ? "knowledge.discard" : "common.cancel")}
                    </Button>
                    <Button type="submit" size="lg" disabled={add.isPending || save.isPending}>
                        {t(note ? "common.save" : "knowledge.addNote")}
                    </Button>
                </div>
            </form>
        </>
    );
}
