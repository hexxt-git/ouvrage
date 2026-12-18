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

- Only what the files state, or what follows from them by plain arithmetic. No usual values, no guess, nothing from your own knowledge. A wrong answer costs more than none.
- \`found\` is false when the files say nothing on it, when they speak of something else than this project, or when they contradict each other on it.
- When they answer a part of it only, give that part if the form of the value allows it; otherwise \`found\` is false.
- Copy figures, names and dates exactly. Write texts in the language asked for, short and complete.
- What the earlier answers say wins over older files.

${MATERIAL_RULE}`;

function answerFromPrompt(input: InterviewSoFar & { question: Question }): string {
    const { question, files, asked, locale } = input;
    return [
        ...filesText(files, FILES_MAX),
        ...backgroundText(input),
        answersText(asked),
        "",
        `The question: ${question.prompt}${question.help ? ` (${question.help})` : ""}`,
        `The value is ${valueForm(question.input)}.`,
        `Write texts in ${LANGUAGE[locale]}. Call \`answer\`.`,
    ].join("\n");
}

export async function answerFrom(
    run: Run,
    input: InterviewSoFar & { question: Question },
    options: RunOptions = {},
): Promise<Answer | null> {
    const { question, locale } = input;
    const files = input.files.filter(({ markdown }) => markdown.trim());
    if (!files.length || question.input.type === "files") return null;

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
                execute: async (_, { found, value }) => {
                    if (found && value !== undefined && value !== null) {
                        try {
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
