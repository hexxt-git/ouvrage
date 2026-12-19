import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { TRPCClientError } from "@trpc/client";
import { useTranslation } from "react-i18next";
import {
    SOURCE_BYTES_MAX,
    type Attachment,
    type Interview,
    type InterviewStep,
    type Question,
    type TypedAnswer,
} from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import type { PickedEntry } from "./answer-source";
import { isReady, startingValue, toAnswer } from "./answers";
import type { InterviewMoves } from "./use-interview";
import { useImport } from "./use-import";
import { useKeeping } from "./use-keeping";
import { useUploads } from "./use-uploads";

const codeOf = (error: unknown) => (error instanceof TRPCClientError ? error.data?.code : undefined);

const nameAndSize = ({ name, size }: Attachment): Attachment => ({ name, size });

/** `failed` never got there and can be sent again; `unread` did, and couldn't be read. */
type FileState = "filled" | "nothing" | "failed" | "unread";
/** What became of the last files given for a question, and what was typed before. */
type FromFile = { name: string; state: FileState; given: File[] | PickedEntry; before: TypedAnswer };

/** What the interview's page needs: the question that is up, what is typed, and where it goes. */
export function useAnswering({
    interview,
    moves,
    edit,
    onEdit,
    onFinished,
    onImported,
}: {
    interview: Interview;
    moves: InterviewMoves;
    /** The question whose answer is open again. */
    edit: string | undefined;
    onEdit: (questionId: string | undefined) => void;
    onFinished: (documentId: string) => void;
    /** A file became the document as it stands. */
    onImported: (documentId: string) => void;
}) {
    const { t, i18n } = useTranslation();
    const { steps, project, question } = interview;
    const { sending } = moves;
    const reading = moves.reading?.[0]?.name ?? interview.reading[0] ?? null;
    const keeping = useKeeping(interview.id, moves.keep);
    const [fromFile, setFromFile] = useState<Record<string, FromFile>>({});
    const [seenUnread, setSeenUnread] = useState("");
    /** Files given before the first answer: they may be the document itself. */
    const [given, setGiven] = useState<{ files: File[]; sorting: boolean } | null>(null);
    /** The files being sorted, until the person takes them back. */
    const sorted = useRef<File[]>(null);
    const uploads = useUploads();
    const importing = useImport(project.id, uploads, onImported);
    const [tried, setTried] = useState<string | null>(null);
    const [closing, setClosing] = useState(false);
    /** An answer given before was changed, and what follows from it wasn't found again yet. */
    const corrected = useRef(false);
    const [arrived] = useState({ steps: steps.length, at: interview.updatedAt });
    const headingId = useId();
    /** Set at once, where `moves.busy` waits for the next render. */
    const moving = useRef(false);
    const words = { t, locale: i18n.resolvedLanguage ?? "en" };

    const open = sending || moves.finishing ? undefined : steps.find((step) => step.question.id === edit);
    const waitingFor = sending && question?.id === sending.questionId ? question : null;
    const thinking =
        !open &&
        !moves.finishing &&
        Boolean(waitingFor || reading || interview.thinking || closing || (moves.busy && interview.stalled));
    const asked = moves.finishing ? null : (open?.question ?? (sending || thinking ? null : question));
    const typed: TypedAnswer | null = asked && (keeping.typed[asked.id] ?? interview.typed[asked.id] ?? null);
    const value = asked && (typed ? typed.value : startingValue(asked, open?.answer ?? null));
    const source = typed ? typed.source : (open?.source ?? null);
    const unread = interview.unread.join(", ");
    const file: Pick<FromFile, "name" | "state"> | null = !asked
        ? null
        : (fromFile[asked.id] ??
          (typed?.source && !open
              ? { name: typed.source, state: "filled" }
              : unread && unread !== seenUnread && !open
                ? { name: unread, state: "unread" }
                : null));
    const ended = !question && !interview.stalled && !thinking;
    const waiting = moves.busy || uploads.sending !== null || thinking;
    const latest = useRef(value);
    useEffect(() => {
        latest.current = value;
    });

    /** Keeps what is typed. Over an answer already given it counts at once. */
    function put({ id, input }: Question, next: TypedAnswer) {
        const given = steps.find((step) => step.question.id === id)?.answer;
        if (given) corrected.current = true;
        keeping.put(id, {
            ...next,
            answer: given && isReady(input, next.value) ? toAnswer(input, next.value, words) : null,
        });
    }
    const forgetFile = (questionId: string) =>
        setFromFile((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== questionId)));

    /** When a move fails the question is back with what was typed, and `moves.error` says why. */
    async function run(questionId: string, move: () => Promise<unknown>) {
        if (moving.current || waiting) return;
        moving.current = true;
        moves.clearError();
        setTried(null);
        try {
            await keeping.during(async () => {
                await move();
                keeping.forget(questionId);
            });
            forgetFile(questionId);
            corrected.current = false;
            if (edit === questionId) onEdit(undefined);
        } catch {
            return;
        } finally {
            moving.current = false;
        }
    }

    async function finish() {
        if (moving.current) return;
        moving.current = true;
        try {
            if (!(await keeping.settle())) return;
            const { id, title } = await moves.finish();
            keeping.forgetAll();
            toast.success(t("interview.end.written", { title }));
            onFinished(id);
        } catch {
            return;
        } finally {
            moving.current = false;
        }
    }

    /** However the corrected answer was closed, what follows from it is found again. */
    const leave = useEffectEvent(async () => {
        if (!corrected.current || interview.scripted) return;
        corrected.current = false;
        setClosing(true);
        try {
            if (await keeping.settled()) await keeping.during(moves.rethink);
        } catch {
            corrected.current = true;
        } finally {
            setClosing(false);
        }
    });
    const opened = useRef(edit);
    useEffect(() => {
        if (opened.current && !edit) void leave();
        opened.current = edit;
    }, [edit]);

    function close() {
        moves.clearError();
        setTried(null);
        if (open) forgetFile(open.question.id);
        onEdit(undefined);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (waiting) return;
        if (asked) {
            if (!isReady(asked.input, value)) return setTried(asked.id);
            if (open?.answer) return close();
            void run(asked.id, () => moves.answer(asked.id, toAnswer(asked.input, value, words), source));
        } else if (interview.stalled) moves.resume().catch(() => {});
        else void finish();
    }

    /** The document itself, or material for one: the agent tells, and the person is asked when it can't. */
    async function sort(files: File[]) {
        sorted.current = files;
        setGiven({ files, sorting: true });
        const said = typeof value === "string" ? value : "";
        const role = await uploads
            .send(files)
            .then((sent) => moves.sort(sent, said))
            .catch(() => "unsure" as const);
        if (sorted.current !== files) return;
        setGiven({ files, sorting: false });
        if (role === "document") return void importing.start(files, { told: true });
        if (role === "unsure") return;
        setGiven(null);
        toast.success(t("interview.import.asMaterial", { count: files.length }), {
            action: {
                label: t("interview.import.keepInstead"),
                onAction: () => void importing.start(files),
            },
        });
        void read(files, { decided: true });
    }

    /** Before the first answer files are read for all they say; after that, for the question on screen. */
    async function read(files: File[], { decided = false } = {}) {
        if (!files.length || waiting) return;
        const big = files.find(({ size }) => size > SOURCE_BYTES_MAX || size === 0);
        if (big && !interview.scripted)
            return void toast.error(
                t(big.size ? "interview.files.tooBig" : "interview.files.empty", { name: big.name }),
            );
        moves.clearError();
        setTried(null);
        if (!steps.length && !interview.scripted && !decided) return void sort(files);
        if (asked) forgetFile(asked.id);
        const { name } = files[0]!;
        const tell = (state: FileState) => {
            const before = { value, source };
            if (asked) setFromFile((all) => ({ ...all, [asked.id]: { name, state, given: files, before } }));
        };
        try {
            const given = interview.scripted ? files.map(nameAndSize) : await uploads.send(files);
            if (asked?.input.type === "files" && !interview.scripted)
                put(asked, { value: [...(latest.current as Attachment[]), ...given], source: null });
            else if (asked && steps.length && asked.input.type !== "files") {
                const { answer } = await moves.look(asked.id, name, { files: given });
                tell(answer ? "filled" : "nothing");
                if (answer) put(asked, { value: answer.value, source: name });
            } else {
                const known = steps.filter(({ source }) => source).length;
                const after = await keeping.during(() => moves.attach(given));
                if (after.reading.length) return;
                const count = after.steps.filter(({ source }) => source).length - known;
                toast.success(t("interview.files.found", { count, name }));
            }
        } catch (error) {
            tell(codeOf(error) === "UNPROCESSABLE_CONTENT" ? "unread" : "failed");
        }
    }

    /** Looks for the answer to the question on screen in something the knowledge base has. */
    async function readEntry(given: PickedEntry) {
        if (!asked || waiting) return;
        moves.clearError();
        setTried(null);
        forgetFile(asked.id);
        const { origin, id, title: name } = given;
        const tell = (state: FileState) => {
            const before = { value, source };
            setFromFile((all) => ({ ...all, [asked.id]: { name, state, given, before } }));
        };
        try {
            const { answer } = await moves.look(asked.id, name, { entry: { origin, id } });
            tell(answer ? "filled" : "nothing");
            if (answer) put(asked, { value: answer.value, source: name });
        } catch {
            tell("failed");
        }
    }

    const sent: Pick<InterviewStep, "status" | "answer" | "assignees" | "source"> | null = sending && {
        status: sending.answer ? "answered" : sending.emails.length ? "assigned" : "skipped",
        answer: sending.answer,
        assignees: project.people.filter(({ email }) => sending.emails.includes(email)),
        source: sending.source,
    };
    const lines: InterviewStep[] = steps.map((step) => {
        if (sent && sending?.questionId === step.question.id) return { ...step, ...sent };
        const kept = keeping.typed[step.question.id];
        return step.answer && kept?.answer
            ? { ...step, answer: kept.answer, source: kept.source, assignees: [] }
            : step;
    });
    if (waitingFor && sent) lines.push({ question: waitingFor, ...sent });

    return {
        interview,
        moves,
        /** The server can't be reached; nothing typed is lost. */
        unreached: moves.unreached || keeping.failing,
        /** The steps with the latest changes, whether the server has them yet or not. */
        lines,
        /** The step being corrected. */
        open,
        /** The question on screen: the one being corrected, else the next one. */
        asked,
        value,
        change(next: unknown) {
            if (!asked) return;
            if (moves.error) moves.clearError();
            if (asked.input.type !== "files") return put(asked, { value: next, source: null });
            const files = next as (File | Attachment)[];
            // A File has nothing JSON can carry: it is uploaded, or for the script only named.
            if (interview.scripted) return put(asked, { value: files.map(nameAndSize), source: null });
            const isNew = (file: File | Attachment): file is File => file instanceof File;
            const kept = files.filter((file) => !isNew(file));
            if (kept.length !== (value as Attachment[]).length) put(asked, { value: kept, source: null });
            void read(files.filter(isNew));
        },
        given,
        /** Answers from them. */
        takeGiven() {
            setGiven(null);
            void read(given!.files, { decided: true });
        },
        dropGiven() {
            sorted.current = null;
            setGiven(null);
        },
        importing,
        /** What became of the file used for the question on screen. */
        file,
        /** Puts back what was typed before the file was read. */
        dropFile() {
            if (!asked || !file) return;
            const before = fromFile[asked.id]?.before ?? { value: startingValue(asked, null), source: null };
            if (file.state === "filled") put(asked, before);
            if (!fromFile[asked.id]) setSeenUnread(unread);
            forgetFile(asked.id);
        },
        /** Sends what didn't get there again. */
        retryFile() {
            const given = asked && fromFile[asked.id]?.given;
            if (given) void (Array.isArray(given) ? read(given, { decided: true }) : readEntry(given));
        },
        uploading: uploads.sending,
        /** The file being read for its answers, before there is a question. */
        reading,
        /** Something is on its way: nothing else can be sent. */
        waiting,
        /** The question that is up may be another one once the answer being changed is closed. */
        unsettled: !interview.scripted && Boolean(open && keeping.typed[open.question.id]?.answer),
        incomplete: asked !== null && tried === asked.id && !isReady(asked.input, value),
        opening: steps.length === 0,
        thinking,
        ended,
        /** Names whatever is up, to notice when it changes. */
        shown: thinking ? "thinking" : (asked?.id ?? (ended ? "end" : "stalled")),
        /** When the person came back to an interview already started; null after their first move. */
        returnedAt: arrived.steps > 0 && arrived.steps === steps.length ? arrived.at : null,
        /** How many steps were there on arrival: those don't animate in. */
        arrivedWith: arrived.steps,
        headingId,
        submit,
        read,
        readEntry,
        /** Writes the document from the answers there are. The questions left go with it. */
        finish,
        reopen(questionId: string | undefined) {
            moves.clearError();
            setTried(null);
            onEdit(questionId);
        },
        close,
        restart: () =>
            keeping
                .during(async () => {
                    await moves.restart();
                    keeping.forgetAll();
                    setFromFile({});
                })
                .catch(() => {}),
        skip: ({ id }: Question) => void run(id, () => moves.skip(id)),
        assign: ({ id }: Question, emails: string[]) => void run(id, () => moves.assign(id, emails)),
    };
}

export type Answering = ReturnType<typeof useAnswering>;

/**
 * Brings what is up (`data-current`, which must take focus) to the bottom of the view each time it changes, or its
 * top into view when it doesn't fit, and focuses it.
 */
export function useFollow(scroller: RefObject<HTMLElement | null>, shown: string) {
    const before = useRef<string | null>(null);
    const follow = useEffectEvent((smooth: boolean) => {
        const box = scroller.current;
        const block = box?.querySelector<HTMLElement>("[data-current]");
        if (!box || !block) return;
        const top = block.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
        const spare = box.clientHeight - block.offsetHeight;
        box.scrollTo({
            top: top - Math.max(spare, 0),
            behavior:
                smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
        });
        // Whoever is writing to the agent goes on writing.
        if (
            document.activeElement?.closest("form") !== box.closest("form") &&
            document.activeElement?.matches("[role=textbox]")
        )
            return;
        // Only a text field takes the cursor: a ring around the first of several choices looks like an answer.
        const first = block.querySelector<HTMLElement>(
            "[data-answer] :is(input, textarea, button, [role=textbox]):not([data-file] *, [role=toolbar] *)",
        );
        const writes = first?.matches("textarea, [role=textbox], input:is([type='text'], :not([type]))");
        (writes ? first! : block).focus({ preventScroll: true });
        if (first?.matches("[role=textbox]")) {
            getSelection()?.selectAllChildren(first);
            getSelection()?.collapseToEnd();
        }
    });
    useEffect(() => {
        if (before.current === shown) return;
        follow(before.current !== null);
        before.current = shown;
    }, [shown]);
}
