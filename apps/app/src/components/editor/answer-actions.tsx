import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { detailGroups, type AssistantAction } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { toast } from "@ouvrage/ui/toast";
import { OfferRow, OpenDocumentOffer } from "@/components/common/offer-row";
import { localeOf } from "@/i18n";
import { namesOf } from "@/libs/names";
import { useTRPC } from "@/trpc";
import { useShownDetail } from "./document-details";
import type { Desk } from "./use-desk";
import { useExport } from "./use-document";

type Of<Type extends AssistantAction["type"]> = Extract<AssistantAction, { type: Type }>;

const iconClass = "size-5";

/** The buttons under an answer. */
export function AnswerActions({ desk, actions }: { desk: Desk; actions: AssistantAction[] }) {
    const { t } = useTranslation();
    if (!actions.length) return null;
    return (
        <ul
            aria-label={t("offers.label")}
            className="w-full overflow-hidden rounded-card border border-edge font-display"
        >
            {actions.map((action) => (
                <Action key={action.id} desk={desk} action={action} />
            ))}
        </ul>
    );
}

function Action({ desk, action }: { desk: Desk; action: AssistantAction }) {
    switch (action.type) {
        case "open":
            return <OpenDocumentOffer offer={action} />;
        case "create":
            return <Create desk={desk} action={action} />;
        case "submit":
            return <Submit desk={desk} />;
        case "export":
            return <Export desk={desk} action={action} />;
        case "detail":
            return <Detail desk={desk} action={action} />;
        case "note":
            return <Note desk={desk} action={action} />;
        case "send":
            return <Send desk={desk} action={action} />;
    }
}

/** Opens the questions for another document, with the first one filled in to be checked. */
function Create({ desk, action: { title, prompt } }: { desk: Desk; action: Of<"create"> }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const navigate = useNavigate();
    const { project } = desk.document;
    const begin = useMutation(
        trpc.interviews.keep.mutationOptions({
            onSuccess: (_, { interviewId }) =>
                void navigate({
                    to: "/projects/$id/new",
                    params: { id: project.id },
                    search: { interview: interviewId },
                }),
            onError: () => void toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <OfferRow
            icon={<Icon name="add" className={iconClass} />}
            title={t("offers.create.title", { title, interpolation: { escapeValue: false } })}
            detail={prompt}
            action={t("offers.create.action")}
            disabled={begin.isPending}
            onPress={() =>
                begin.mutate({
                    projectId: project.id,
                    interviewId: crypto.randomUUID(),
                    questionId: "need",
                    value: prompt,
                    answer: null,
                    locale: localeOf(i18n.resolvedLanguage),
                })
            }
        />
    );
}

function Submit({ desk: { document, status, issuesOpen } }: { desk: Desk }) {
    const { t } = useTranslation();
    return (
        <OfferRow
            icon={<Icon name="document-text" className={iconClass} />}
            title={t("offers.submit.title")}
            note={issuesOpen ? t("editor.issues", { count: issuesOpen }) : undefined}
            action={t("offers.submit.action")}
            done={document.status !== "draft" && t("offers.submit.done")}
            disabled={status.isPending || document.archived}
            onPress={() => status.mutate({ id: document.id, status: "review" })}
        />
    );
}

const FORMATS = { docx: "Word", pdf: "PDF", md: "Markdown" };
const FILES = { docx: "file-word", pdf: "file-pdf", md: "file-markdown" } as const;

function Export({ desk: { document, saving }, action: { format } }: { desk: Desk; action: Of<"export"> }) {
    const { t } = useTranslation();
    const { exporting, exportAs } = useExport(document.id, saving);
    return (
        <OfferRow
            icon={<Icon name={FILES[format]} className={iconClass} />}
            title={t("offers.export.title", { format: FORMATS[format] })}
            action={t(exporting ? "editor.exporting" : "offers.export.action")}
            disabled={exporting}
            onPress={() => exportAs({ format })}
        />
    );
}

function Detail({ desk, action: { field, value } }: { desk: Desk; action: Of<"detail"> }) {
    const { t } = useTranslation();
    const { document, editable, setDetail } = desk;
    const shown = useShownDetail({ ...document, details: { [field]: value } });
    const label = detailGroups(document.kind, document.details)
        .flatMap(({ fields }) => fields)
        .find(({ id }) => id === field)?.label;
    const done = document.details[field] === value;
    if (!label && !done) return null;
    return (
        <OfferRow
            icon={<Icon name="document-text" className={iconClass} />}
            title={`${label ? t(`editor.details.fields.${label}`) : t("editor.details.title")} · ${shown(field)}`}
            action={t("offers.detail.action")}
            done={done && t("offers.detail.done")}
            disabled={!editable}
            onPress={() => setDetail(field, value)}
        />
    );
}

function Note({ desk, action: { id, title, markdown, done } }: { desk: Desk; action: Of<"note"> }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const add = useMutation(
        trpc.knowledge.addNote.mutationOptions({
            onSuccess: () => {
                desk.settleAction(id);
                void queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
            },
            onError: () => void toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <OfferRow
            icon={<Icon name="book" className={iconClass} />}
            title={title}
            note={t("offers.note.where")}
            detail={markdown}
            action={t("offers.note.action")}
            done={(done || add.isSuccess) && t("offers.note.done")}
            disabled={add.isPending}
            onPress={() => add.mutate({ title, markdown, projectIds: [desk.document.project.id] })}
        />
    );
}

/** The email only leaves once this is pressed. */
function Send({ desk: { editable, questions }, action: { prompt, to } }: { desk: Desk; action: Of<"send"> }) {
    const { t, i18n } = useTranslation();
    const own = questions.questions.find(({ question }) => question.prompt === prompt);
    const name = namesOf(to, i18n.resolvedLanguage);
    return (
        <OfferRow
            icon={<Icon name="chat" className={iconClass} />}
            title={t("offers.send.title", { name })}
            detail={prompt}
            action={t("offers.send.action")}
            done={
                own?.status === "waiting"
                    ? t("offers.send.done")
                    : own?.status !== "open" && t("offers.send.settled")
            }
            disabled={!editable}
            onPress={() =>
                own &&
                questions.send(
                    own.question.id,
                    to.map(({ email }) => email),
                )
            }
        />
    );
}
