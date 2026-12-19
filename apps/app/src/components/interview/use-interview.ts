import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Answer, Attachment, Interview, KnowledgeRef } from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { isUnreached, untilReached } from "@/libs/unsent";
import { useTRPC } from "@/trpc";
import type { Kept } from "./use-keeping";

/** The live stream says when the agent is done; this is for when the stream is down. */
const LOOK_AGAIN_MS = 4000;
const SAID_MAX = 1000;

/** A step on its way to the server. */
type Sending = {
    questionId: string;
    answer: Answer | null;
    emails: string[];
    source: string | null;
};

/** One interview of a project and everything that moves it forward. */
export function useInterview(projectId: string, interviewId: string) {
    const which = { projectId, interviewId };
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const locale = localeOf(i18n.resolvedLanguage);
    const options = trpc.interviews.get.queryOptions(
        { ...which, locale },
        {
            retry: (failures, error) =>
                isUnreached(error) || (failures < 3 && (error.data?.httpStatus ?? 0) >= 500),
            retryDelay: (failures) => Math.min(1000 * 2 ** failures, 5000),
            refetchInterval: ({ state: { data } }) =>
                data &&
                (data.thinking ||
                    data.reading.length > 0 ||
                    data.remarks.some(({ status }) => status === "reading"))
                    ? LOOK_AGAIN_MS
                    : false,
        },
    );
    const query = useQuery(options);
    const online = useSyncExternalStore(
        (listener) => onlineManager.subscribe(listener),
        () => onlineManager.isOnline(),
    );

    function keep(after: Interview) {
        queryClient.setQueryData(options.queryKey, after);
        void queryClient.invalidateQueries({ queryKey: trpc.projects.get.queryKey({ id: projectId }) });
        void queryClient.invalidateQueries({ queryKey: trpc.interviews.open.queryKey() });
    }

    /** What changed besides the answer just given, whether a move or the live stream brought it. */
    const tell = useEffectEvent((before: Interview, after: Interview) => {
        const now = new Map(after.steps.map((step) => [step.question.id, step]));
        const dropped = before.steps.filter(({ question }) => !now.has(question.id)).length;
        if (dropped && after.steps.length) toast.success(t("interview.told.dropped", { count: dropped }));
        for (const step of before.steps) {
            const { question, status } = step;
            const { status: current, assignees, declined } = now.get(question.id) ?? {};
            if (status === "assigned" && current === "answered" && assignees?.length)
                toast.success(t("interview.told.replied", { name: assignees[0]!.name }), {
                    description: question.prompt,
                });
            const last = declined?.at(-1);
            if (status === "assigned" && last && declined!.length > (step.declined?.length ?? 0))
                toast.success(t("interview.told.declined", { name: last.name }), {
                    description: question.prompt,
                });
        }
        const [name] = before.reading;
        if (!name || after.reading.length || after.unread.length) return;
        const count = after.steps.filter(
            ({ source }) => source && before.reading.some((file) => source.includes(file)),
        ).length;
        // What the person has begun to write isn't replaced by what a file says.
        const kept = !count && after.question && after.question.id in after.typed;
        toast.success(
            kept ? t("interview.files.read", { name }) : t("interview.files.found", { count, name }),
        );
    });
    const last = useRef<Interview>(undefined);
    useEffect(() => {
        if (last.current && query.data && last.current !== query.data) tell(last.current, query.data);
        last.current = query.data ?? last.current;
    }, [query.data]);

    /** A refetch on its way could bring back what the interview was before. */
    const onMutate = () => queryClient.cancelQueries({ queryKey: options.queryKey });
    const move = { onMutate, onSuccess: keep, ...untilReached };
    const answer = useMutation(trpc.interviews.answer.mutationOptions(move));
    const skip = useMutation(trpc.interviews.skip.mutationOptions(move));
    const assign = useMutation(trpc.interviews.assign.mutationOptions(move));
    const attach = useMutation(trpc.interviews.attach.mutationOptions(move));
    const say = useMutation(trpc.interviews.say.mutationOptions(move));
    const [lookingIn, setLookingIn] = useState("");
    const look = useMutation(trpc.interviews.look.mutationOptions(untilReached));
    const sort = useMutation(trpc.interviews.sortFiles.mutationOptions(untilReached));
    const resume = useMutation(trpc.interviews.resume.mutationOptions(move));
    const rethink = useMutation(trpc.interviews.rethink.mutationOptions(move));
    const typing = useMutation(
        // Offline it has to fail rather than wait, or nothing else could be sent.
        trpc.interviews.keep.mutationOptions({ onMutate, onSuccess: keep, networkMode: "always" }),
    );
    const restart = useMutation(trpc.interviews.restart.mutationOptions({ onSuccess: keep }));
    const finish = useMutation(
        trpc.interviews.finish.mutationOptions({
            onSuccess: (document) => {
                if (!document) return;
                queryClient.removeQueries({ queryKey: options.queryKey });
                return Promise.all(
                    [
                        trpc.projects.pathKey(),
                        trpc.documents.list.pathKey(),
                        trpc.interviews.open.queryKey(),
                    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
                );
            },
        }),
    );
    const moves = [answer, skip, assign, attach, look, resume, rethink, restart, finish];

    const sending: Sending | null = answer.isPending
        ? {
              questionId: answer.variables.questionId,
              answer: answer.variables.answer,
              emails: [],
              source: answer.variables.source ?? null,
          }
        : skip.isPending
          ? { questionId: skip.variables.questionId, answer: null, emails: [], source: null }
          : assign.isPending
            ? {
                  questionId: assign.variables.questionId,
                  answer: null,
                  emails: assign.variables.emails,
                  source: null,
              }
            : null;
    const reading: Attachment[] | null = attach.isPending ? attach.variables.files : null;

    return {
        interview: query.data,
        notFound: query.isError,
        archived: query.error?.data?.code === "CONFLICT",
        /** The agent isn't configured. */
        unavailable: query.error?.data?.code === "PRECONDITION_FAILED",
        sending,
        reading,
        /** What is being searched for the answer to the question on screen. */
        looking: look.isPending ? lookingIn : null,
        /** The server can't be reached. What was asked of it goes through once it can. */
        unreached: !online || moves.some(({ isPending, failureCount }) => isPending && failureCount > 0),
        busy: moves.some(({ isPending }) => isPending),
        /** Why the last move failed, except for files: their own line says what became of them. */
        error: moves.find((move) => move.isError && move !== look && move !== attach)?.error ?? null,
        /** What is on its way to the agent, or didn't get there. It holds nothing else back. */
        saying: say.isPending || say.isError ? { text: say.variables.text, failed: say.isError } : null,
        say: (text: string) => say.mutate({ ...which, text, locale }),
        finishing: finish.isPending,
        finishFailed: finish.isError,
        clearError: () => moves.forEach((move) => move.isError && move.reset()),
        answer: (questionId: string, given: Answer, source: string | null) =>
            answer.mutateAsync({ ...which, questionId, answer: given, source, locale }),
        keep: (questionId: string, { value, answer: given, source }: Kept) =>
            typing.mutateAsync({
                ...which,
                questionId,
                value: value as never,
                answer: given,
                source,
                locale,
            }),
        skip: (questionId: string) => skip.mutateAsync({ ...which, questionId }),
        assign: (questionId: string, emails: string[]) =>
            assign.mutateAsync({ ...which, questionId, emails }),
        /** In files, or in an entry of the knowledge base, called `name`. */
        look(questionId: string, name: string, where: { files: Attachment[] } | { entry: KnowledgeRef }) {
            setLookingIn(name);
            return look.mutateAsync({ ...which, questionId, ...where });
        },
        attach: (files: Attachment[]) => attach.mutateAsync({ ...which, files, locale }),
        sort: (files: Attachment[], said: string) =>
            sort.mutateAsync({
                projectId,
                files: files.map(({ key, name }) => ({ key: key!, name })),
                said: said.slice(0, SAID_MAX),
                locale,
            }),
        resume: () => resume.mutateAsync(which),
        rethink: () => rethink.mutateAsync(which),
        restart: () => restart.mutateAsync(which),
        /** Writing takes longer than a request may: it is asked for until it is there. */
        async finish() {
            for (;;) {
                const document = await finish.mutateAsync(which);
                if (document) return document;
            }
        },
    };
}

export type InterviewMoves = ReturnType<typeof useInterview>;
