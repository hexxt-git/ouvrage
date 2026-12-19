import type { Answer, Attachment, Interview, Locale, Person, SentQuestion } from "@ouvrage/shared";
import { sampleInterview, type SampleInterview } from "@ouvrage/shared/sample-interview";
import { sampleProject } from "@ouvrage/shared/samples";

const ME = { name: "Amina Haddad", email: "amina@example.com" };

/**
 * Answers the interview routes from memory. `answered` is how many sample answers are already in; `before`
 * then changes the interview, and `delay` is how long the agent takes to think.
 */
export function interviewHandlers({
    answered = 0,
    before,
    delay = 0,
    patch,
}: {
    answered?: number;
    before?: (interview: SampleInterview, people: Person[]) => void;
    delay?: number;
    /** Changes what every route answers with. */
    patch?: (interview: Interview) => Interview;
} = {}) {
    const found = sampleProject("sahara")!;
    const project = { ...found, people: found.people.filter(({ email }) => email !== ME.email) };
    const held = new Map<Locale, SampleInterview>();
    let locale: Locale = "en";
    const current = () => {
        const found = held.get(locale);
        if (found) return found;
        const made = sampleInterview(project, locale, answered);
        before?.(made, project.people);
        held.set(locale, made);
        return made;
    };
    let moved = false;
    const read = () => {
        const interview = current().read();
        if (!moved) interview.updatedAt = new Date(Date.now() - 19 * 3_600_000);
        return patch ? patch(interview) : interview;
    };
    const move =
        <Input>(act: (interview: SampleInterview, input: Input) => void) =>
        async (input: unknown) => {
            if (delay) await new Promise((done) => setTimeout(done, delay));
            moved = true;
            act(current(), input as Input);
            return read();
        };
    return {
        "interviews.get": (input: unknown) => {
            locale = (input as { locale: Locale }).locale;
            return read();
        },
        "interviews.answer": move<{ questionId: string; answer: Answer; source?: string }>(
            (interview, input) => interview.answer(input.questionId, input.answer, input.source),
        ),
        "interviews.skip": move<{ questionId: string }>((interview, { questionId }) =>
            interview.skip(questionId),
        ),
        "interviews.assign": move<{ questionId: string; emails: string[] }>((interview, input) =>
            interview.assign(
                input.questionId,
                project.people.filter(({ email }) => input.emails.includes(email)),
            ),
        ),
        "interviews.keep": async (input: unknown) => {
            const { questionId, value, answer, source } = input as {
                questionId: string;
                value: unknown;
                answer: Answer | null;
                source: string | null;
            };
            current().keep(questionId, { value, source }, answer);
            return read();
        },
        "interviews.look": async (input: unknown) => {
            if (delay) await new Promise((done) => setTimeout(done, delay));
            return { answer: current().look((input as { questionId: string }).questionId) };
        },
        "interviews.attach": move<{ files: Attachment[] }>((interview, { files }) => interview.attach(files)),
        "interviews.say": move<{ text: string }>((interview, { text }) => interview.say(text)),
        "interviews.sortFiles": () => "unsure",
        "interviews.importFile": () => ({ id: "d1", title: "Fleet", incomplete: null }),
        "interviews.resume": move(() => {}),
        "interviews.rethink": async () => read(),
        "interviews.restart": move((interview) => interview.restart()),
        "interviews.finish": () => ({ id: "d1", title: read().title }),
        "interviews.leave": () => {},
    };
}

/** Answers the routes of a question a colleague sent, which `answered` sample answers lead to. */
export function sentHandlers({
    answered = 3,
    patch = {},
}: { answered?: number; patch?: Partial<SentQuestion> } = {}) {
    let locale: Locale = "en";
    let sent: SentQuestion | undefined;
    const current = (): SentQuestion => {
        if (sent) return sent;
        const project = sampleProject("sahara")!;
        const { title, kind, question } = sampleInterview(project, locale, answered).read();
        return (sent = {
            id: "ask",
            project: { id: project.id, name: project.name },
            title,
            kind,
            from: project.people[0]!,
            at: new Date(Date.now() - 2 * 3_600_000),
            question: question!,
            typed: null,
            status: "open",
            by: null,
            ...patch,
        });
    };
    const change = (next: Partial<SentQuestion>) => (sent = { ...current(), ...next });
    return {
        "interviews.sent": () => {
            locale = document.documentElement.lang === "fr" ? "fr" : "en";
            return current();
        },
        "interviews.keepReply": (input: unknown) =>
            change({ typed: { value: (input as { value: unknown }).value, source: null } }),
        "interviews.reply": async () => change({ status: "replied", by: ME }),
        "interviews.decline": async () => change({ status: "declined" }),
    };
}
