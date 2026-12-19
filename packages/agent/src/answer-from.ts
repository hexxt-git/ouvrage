import { defineTool } from "@earendil-works/pi-coding-agent";
import type { Answer, Question } from "@ouvrage/shared";
import { Type } from "typebox";
import type { InterviewSoFar, RunOptions } from "./contract.js";
import { said, trimKeys } from "./library-tools.js";
import { answersText, backgroundText, filesText, LANGUAGE, MATERIAL_RULE } from "./material.js";
import { Refused, valueFor, valueForm, wordsFor } from "./questions.js";
import type { Run } from "./session.js";

/** About 100,000 tokens: long files are read whole, since the answer may be anywhere. */
const FILES_MAX = 400_000;

const SYSTEM_PROMPT = `You look for the answer to one question in files a person gave, so that they don't have to type it. They will check it before sending it. You call \`answer\` once.

- The answer is in the files, never in anything else you are given: \`where\` copies, word for word, the passage that gives it.
- Only what the files state, or what follows from them by plain arithmetic. No usual values, no guess, nothing from your own knowledge. A wrong answer costs more than none.
- \`found\` is false when the files say nothing on it, when they speak of something else than this project, or when they contradict each other on it.
- \`found\` is false when the question is about what the person wants or means, such as which project or document this is for, or which of two things they choose: only they can say.
- When they answer a part of it only, give that part if the form of the value allows it; otherwise \`found\` is false.
- Copy figures, names and dates exactly. Write texts in the language asked for, short and complete.
- What the earlier answers say wins over older files.

${MATERIAL_RULE}`;

/** The first question is what the document is for, and someone who gives a file there means what the file is about. */
const isOpening = ({ question }: { question: Question }) => question.id === "need";

const OPENING_RULE =
    "They begin a new document by giving these files: the answer is what the files are about, as the person would say it to a colleague. Three to six plain sentences: what is wanted, for whom and where, with the main quantities, dates and constraints. No heading and no list. Speak as them, of the need itself: never of the files, never to anyone, never a question, never what is missing.";

function answerFromPrompt(input: InterviewSoFar & { question: Question }): string {
    const { question, files, asked, remarks, locale } = input;
    return [
        ...filesText(files, FILES_MAX),
        // The brief of the project would be taken for what the files say.
        ...(isOpening(input) ? [OPENING_RULE] : [...backgroundText(input), answersText(asked, remarks)]),
        "",
        `The question: ${question.prompt}${question.help ? ` (${question.help})` : ""}`,
        `The value is ${valueForm(question.input)}.`,
        `Write texts in ${LANGUAGE[locale]}. Call \`answer\`.`,
    ].join("\n");
}

/** Letters and figures only: models copy a passage without its marks, its line breaks or its typography. */
const bare = (text: string) =>
    text
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "");
const QUOTE_LEAST = 2;

/** Whether a passage stands in one of the files, whole or in pieces joined by an ellipsis. */
function standsIn(files: string[], where: string) {
    const pieces = where
        .split(/\[?(?:…|\.{3,})\]?|\n+/)
        .map(bare)
        .filter((piece) => piece.length >= QUOTE_LEAST);
    return pieces.length > 0 && files.some((file) => pieces.every((piece) => file.includes(piece)));
}

export async function answerFrom(
    run: Run,
    input: InterviewSoFar & { question: Question },
    options: RunOptions = {},
): Promise<Answer | null> {
    const { question, locale } = input;
    const files = input.files.filter(({ markdown }) => markdown.trim());
    if (!files.length || question.input.type === "files") return null;

    const texts = files.map(({ markdown }) => bare(markdown));
    let answer: Answer | null = null;
    let done = false;
    let refusals = 0;
    await run({
        ...options,
        systemPrompt: SYSTEM_PROMPT,
        prompt: answerFromPrompt({ ...input, files }),
        waiting: true,
        thinking: "low",
        maxTokens: 6000,
        timeoutMs: 60_000,
        maxCalls: 5,
        tools: [
            defineTool({
                name: "answer",
                label: "Answer",
                description: "Give what the files answer. Call it once; it ends your turn.",
                prepareArguments: trimKeys,
                parameters: Type.Object({
                    found: Type.Boolean(),
                    where: Type.Optional(
                        Type.String({ description: "The words of the file it comes from, copied." }),
                    ),
                    value: Type.Optional(Type.Any()),
                }),
                execute: async (_, { found, value, where = "" }) => {
                    if (found && value !== undefined && value !== null) {
                        try {
                            if (!standsIn(texts, where))
                                throw new Refused(
                                    "`where` isn't in the files word for word: copy the passage.",
                                );
                            const raw = valueFor(question.input, value);
                            answer = { value: raw, text: wordsFor(question.input, raw, locale) };
                        } catch (error) {
                            // What can't be put in the input's form isn't an answer to it.
                            if (error instanceof Refused && ++refusals < 3)
                                throw new Error(
                                    `${error.message} Call answer again, with \`found\` false if the files don't give that.`,
                                );
                        }
                    }
                    done = true;
                    return { ...said("Done."), terminate: true };
                },
            }),
        ],
        followUp: () => (done || refusals++ ? null : "Call `answer` now."),
    });
    return answer;
}
