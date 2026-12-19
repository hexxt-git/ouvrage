import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { TRPCClientError } from "@trpc/client";
import { READABLE_FILES, SOURCE_BYTES_MAX, type Attachment, type DocumentQuestion } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { FileInput } from "@ouvrage/ui/file-input";
import { toast } from "@ouvrage/ui/toast";
import { AnswerSource, type PickedEntry } from "@/components/interview/answer-source";
import { isReady, startingValue, toAnswer } from "@/components/interview/answers";
import { fileTypes } from "@/components/interview/inputs/files-input";
import { QuestionInput } from "@/components/interview/inputs/question-input";
import { SendTo, UsedFile } from "@/components/interview/question-parts";
import { useKeeping } from "@/components/interview/use-keeping";
import { useUploads } from "@/components/interview/use-uploads";
import { quiet, type Asking } from "./chat-questions";

type FromFile = { name: string; state: "filled" | "nothing" | "failed" | "unread"; again: () => void };

/** The question with its input, and what to do with one that can't be answered. */
export function QuestionReply({
    item,
    questions: { documentId, keep, answer, look, drop, send, open },
    projectId,
    people,
    onWorkIn,
    busy,
}: { item: DocumentQuestion } & Asking) {
    const { t, i18n } = useTranslation();
    const { question } = item;
    const { id, input, suggestion, prompt } = question;
    const keeping = useKeeping(`questions/${documentId}/${id}`, (_, { value, source }) =>
        keep(id, value, source),
    );
    const uploads = useUploads();
    const [looking, setLooking] = useState<string | null>(null);
    const [file, setFile] = useState<FromFile | null>(null);
    const [tried, setTried] = useState(false);
    const [state, setState] = useState<"sending" | "failed" | null>(null);
    const headingId = useId();
    const typed = keeping.typed[id] ?? item.typed;
    const value = typed ? typed.value : startingValue(question, item.answer);
    const ready = isReady(input, value);
    const waiting = state === "sending" || looking !== null || uploads.sending !== null;
    const put = (next: unknown, source: string | null = null) =>
        keeping.put(id, { value: next, source, answer: null });

    /** Files answer the question themselves when it asks for some; else they are searched for what they say to it. */
    async function read(files: File[], kept: Attachment[] = []) {
        if (!files.length || waiting) return;
        const wrong = files.find(({ size }) => size > SOURCE_BYTES_MAX || size === 0);
        if (wrong)
            return void toast.error(
                t(wrong.size ? "interview.files.tooBig" : "interview.files.empty", { name: wrong.name }),
            );
        const { name } = files[0]!;
        setFile(null);
        try {
            const given = await uploads.send(files);
            if (input.type === "files") return put([...kept, ...given]);
            await find(name, { files: given }, () => void read(files));
        } catch {
            setFile({ name, state: "failed", again: () => void read(files, kept) });
        }
    }

    async function find(
        name: string,
        where: { files: Attachment[] } | { entry: Pick<PickedEntry, "origin" | "id"> },
        again: () => void,
    ) {
        setLooking(name);
        setFile(null);
        try {
            const { answer } = await look({ documentId, questionId: id, ...where });
            if (answer) put(answer.value, name);
            setFile({ name, state: answer ? "filled" : "nothing", again });
        } catch (error) {
            const unread = error instanceof TRPCClientError && error.data?.code === "UNPROCESSABLE_CONTENT";
            setFile({ name, state: unread ? "unread" : "failed", again });
        } finally {
            setLooking(null);
        }
    }
    const readEntry = ({ origin, id, title }: PickedEntry): void =>
        void find(title, { entry: { origin, id } }, () => readEntry({ origin, id, title }));

    function change(next: unknown) {
        setState(null);
        if (input.type !== "files") return put(next);
        const files = next as (File | Attachment)[];
        const kept = files.filter((file): file is Attachment => !(file instanceof File));
        if (kept.length !== (value as Attachment[]).length) put(kept);
        void read(
            files.filter((file) => file instanceof File),
            kept,
        );
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (waiting) return;
        if (!ready) return setTried(true);
        const given = toAnswer(input, value, { t, locale: i18n.resolvedLanguage ?? "en" });
        setState("sending");
        try {
            await keeping.during(async () => {
                await answer({
                    documentId,
                    questionId: id,
                    answer: given,
                    source: typed?.source ?? null,
                });
                keeping.forgetAll();
            });
        } catch {
            return setState("failed");
        }
        open(null);
        if (!busy) onWorkIn({ ...item, status: "answered", answer: given });
    }

    return (
        <FileInput
            multiple
            aria-label={t("interview.files.choose")}
            accept={READABLE_FILES}
            value={[]}
            onValueChange={(files) => void read(files, input.type === "files" ? (value as Attachment[]) : [])}
            onReject={() =>
                toast.error(t("interview.files.rejected", { types: fileTypes(READABLE_FILES, t) }))
            }
            announcement={() => null}
        >
            <form
                aria-label={prompt}
                onSubmit={(event) => void submit(event)}
                className="@container flex flex-col gap-3 px-3.5 pt-1 pb-3"
            >
                <span id={headingId} className="sr-only">
                    {prompt}
                </span>
                <UsedFile
                    answering={{
                        moves: { looking },
                        uploading: uploads.sending,
                        file,
                        dropFile() {
                            if (file?.state === "filled") put(startingValue(question, item.answer));
                            setFile(null);
                        },
                        retryFile: () => file?.again(),
                    }}
                />
                <QuestionInput question={question} value={value} onChange={change} labelledBy={headingId} />
                {suggestion && !item.answer && !file && (
                    <p className="text-[13px] font-medium text-muted">{suggestion.reason}</p>
                )}
                {tried && !ready && (
                    <p role="alert" className="text-[13px] font-medium text-danger">
                        {t("interview.sent.incomplete")}
                    </p>
                )}
                {state === "failed" && (
                    <p role="alert" className="text-[13px] font-medium text-danger">
                        {t("interview.failed")}
                    </p>
                )}
                {keeping.failing && (
                    <p role="status" className="text-[13px] font-medium text-ink-soft">
                        {t("interview.unreached")}
                    </p>
                )}
                <div className="-ms-2.5 flex flex-wrap items-center">
                    <Button variant="ghost" className={quiet} disabled={waiting} onClick={() => drop(id)}>
                        {t("questions.drop")}
                    </Button>
                    <SendTo people={people} onSend={(emails) => send(id, emails)} className={quiet} />
                    {input.type !== "files" && (
                        <AnswerSource
                            projectId={projectId}
                            disabled={waiting}
                            onPick={readEntry}
                            className={quiet}
                        />
                    )}
                </div>
                <Button type="submit" className="h-9 self-end px-4 text-sm" disabled={waiting}>
                    {t("questions.answer")}
                </Button>
            </form>
        </FileInput>
    );
}
