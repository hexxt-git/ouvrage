import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DOCUMENT_TITLE_MAX } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldDescription, FieldLabel } from "@ouvrage/ui/field";
import { Input, Textarea } from "@ouvrage/ui/input";
import { localeOf } from "@/i18n";
import { usePreferences } from "@/stores/preferences";
import { trpcClient, useTRPC } from "@/trpc";

type Section = { heading: string; body: string };

export function DraftPanel() {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const status = useQuery(trpc.agent.status.queryOptions());
    const kind = usePreferences((state) => state.lastKind);
    const [title, setTitle] = useState("");
    const [brief, setBrief] = useState("");
    const [text, setText] = useState("");
    const [sections, setSections] = useState<Section[]>([]);
    const [running, setRunning] = useState(false);
    const [failed, setFailed] = useState(false);
    const stream = useRef<{ unsubscribe(): void } | null>(null);

    function start(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setText("");
        setSections([]);
        setFailed(false);
        setRunning(true);
        stream.current = trpcClient.agent.draft.subscribe(
            { kind, title, brief, locale: localeOf(i18n.resolvedLanguage) },
            {
                onData: (event) => {
                    if (event.type === "text") setText((current) => current + event.delta);
                    if (event.type === "section") {
                        setSections((current) => [
                            ...current.filter((section) => section.heading !== event.section.heading),
                            event.section,
                        ]);
                    }
                    if (event.type === "done") {
                        setSections(event.sections);
                        stop();
                    }
                },
                onError: () => {
                    setFailed(true);
                    stop();
                },
            },
        );
    }

    function stop() {
        stream.current?.unsubscribe();
        stream.current = null;
        setRunning(false);
    }

    return (
        <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
            <h2 className="font-semibold">{t("draft.title")}</h2>
            {status.data && !status.data.configured ? (
                <p className="text-sm text-muted">{t("draft.notConfigured")}</p>
            ) : (
                <form onSubmit={start} className="flex flex-col gap-3">
                    <Field>
                        <FieldLabel>{t("documents.titleLabel")}</FieldLabel>
                        <Input
                            required
                            maxLength={DOCUMENT_TITLE_MAX}
                            value={title}
                            onValueChange={(value) => setTitle(value)}
                        />
                    </Field>
                    <Field>
                        <FieldLabel>{t("draft.brief")}</FieldLabel>
                        <Textarea maxLength={4000} value={brief} onValueChange={(value) => setBrief(value)} />
                        <FieldDescription>{t("draft.briefHint")}</FieldDescription>
                    </Field>
                    {running ? (
                        <Button variant="secondary" onClick={stop}>
                            {t("draft.stop")}
                        </Button>
                    ) : (
                        <Button type="submit">{t("draft.start")}</Button>
                    )}
                </form>
            )}
            {failed && (
                <p role="alert" className="text-sm text-danger">
                    {t("draft.failed")}
                </p>
            )}
            {sections.length > 0 && (
                <div className="flex flex-col gap-2">
                    <p className="text-xs text-muted">{t("draft.sections", { count: sections.length })}</p>
                    {sections.map((section) => (
                        <article key={section.heading} className="rounded-control bg-ground p-3">
                            <h3 className="text-sm font-semibold">{section.heading}</h3>
                            <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{section.body}</p>
                        </article>
                    ))}
                </div>
            )}
            {text && <p className="text-xs whitespace-pre-wrap text-muted">{text}</p>}
        </section>
    );
}
