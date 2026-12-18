import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DOCUMENT_KINDS, DOCUMENT_TITLE_MAX, type DocumentKind } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { usePreferences } from "@/stores/preferences";
import { useTRPC } from "@/trpc";

export function CreateDocumentForm() {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { lastKind, setLastKind } = usePreferences();
    const [title, setTitle] = useState("");
    const create = useMutation(
        trpc.documents.create.mutationOptions({
            onSuccess: () => setTitle(""),
            onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.documents.list.queryKey() }),
        }),
    );

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        create.mutate({ title, kind: lastKind });
    }

    return (
        <form
            onSubmit={submit}
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
        >
            <h2 className="font-semibold">{t("documents.newTitle")}</h2>
            <Field>
                <FieldLabel>{t("documents.titleLabel")}</FieldLabel>
                <Input
                    required
                    pattern=".*\S.*"
                    maxLength={DOCUMENT_TITLE_MAX}
                    value={title}
                    onValueChange={(value) => setTitle(value)}
                />
                <FieldError />
            </Field>
            <Field>
                <FieldLabel>{t("documents.kindLabel")}</FieldLabel>
                <Select
                    value={lastKind}
                    onValueChange={(value) => value && setLastKind(value as DocumentKind)}
                >
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {DOCUMENT_KINDS.map((kind) => (
                            <SelectItem key={kind} value={kind}>
                                {t(`documents.kinds.${kind}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </Field>
            <Button type="submit" disabled={create.isPending}>
                {t("documents.create")}
            </Button>
        </form>
    );
}
