import type { Comparison, Offer } from "@ouvrage/shared";
import type { Assisted, AssistInput, RunOptions } from "./contract.js";
import { figuresIn } from "./figures.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import type { Draw } from "./draw-image.js";
import { Illustrations, IMAGE_RULES } from "./illustrations.js";
import { LookUp } from "./library-tools.js";
import {
    backgroundText,
    CITE_RULE,
    clip,
    detailsText,
    fenced,
    EFFORT_RULE,
    LANGUAGE,
    MATERIAL_RULE,
    PUBLIC_RULE,
    today,
} from "./material.js";
import { languageOf } from "./questions.js";
import type { AgentTool, Run } from "./session.js";
import { COMPARE_RULES, compareTool } from "./tools/compare.js";
import { offerRules, offerTool } from "./tools/offer.js";
import { proposeEditTool, type EditProposal } from "./tools/propose-edit.js";
import { proposeImageTool } from "./tools/propose-image.js";
import { QUESTION_RULES, questionsText, questionTools, type QuestionChanges } from "./tools/questions.js";
import type { WebSearch } from "./web-search.js";

const SYSTEM_PROMPT = `You help a team in Algeria write one requirement document: you answer questions about it and propose changes to its text. You know how such documents are argued over, and you say it when a request would weaken this one.

# Pace

Act at once. When the request says what to change, your first move is the calls that change it, without announcing them. Never look twice for the same thing.

# Changing the text

- Propose every change first, all the calls in one turn when you can, and write the reply after.
- Call propose_edit once per passage; never write the new text in your reply instead. People accept or reject each change.
- Change only what was asked, everywhere it has to change: if a figure or a date moves, so do the totals and the other passages that repeat it. Keep each passage as short as the change allows.
- The new text has the language and the style of the document: exact, testable, no filler.
- Never invent: a place, a means, a figure, a duration, a date or a name that the document, the person or the library didn't give is an invention, however plausible. Asked to make something precise, use what the document already says elsewhere. Where a fact is missing, still propose the exact wording, with a blank in square brackets that names it, like [start-up time, in seconds], and call ask_questions for that fact.
- A budget stays out of a cahier des charges and of termes de référence: bidders read them. Never write it there, wherever you found it.
- A new section goes at the end, numbered after the last one, not between two others.
- A question gets an answer and no change. Look in the document first, then in the library.

# Open questions

${QUESTION_RULES}

# Images

Call propose_image when the person asks for an image, a diagram, a sketch or a mock-up, or asks to change one; otherwise don't, though your reply may offer it. One image, unless they asked for several. What the document doesn't say of how the thing looks, choose plainly and say so in a few words in your reply; don't ask first. To change an image, give its address in replaces. Never write an image or its address in your reply.
${IMAGE_RULES}

# Looking up

${EFFORT_RULE} Link the page you rely on as [title](address). Say so when sources disagree, and when nothing settles it; don't answer from memory on law, thresholds or rates. ${PUBLIC_RULE} So check first, in the document and what is known of the company, which the buyer is.

# Comparing

${COMPARE_RULES}

# The reply

- In the language of the request. Short Markdown: one to four sentences, or a short list when there are several points. No heading, no table, no repeat of the new text.
- Say what you changed and why, or the answer first and then its ground. A section is named by its heading, without a link. Nothing about your tools or about yourself.
- ${CITE_RULE}

${MATERIAL_RULE}`;

/** Enough for a question that needs several sources; a plain change uses none. */
const LOOK_UPS = 14;
const IMAGES_AT_MOST = 3;
/** Earlier messages beyond these are left out. */
const HISTORY = 12;
const DOCUMENT_MAX = 400_000;
const FILES_MAX = 160_000;

export function assistPrompt(
    input: AssistInput,
    { passages = "", documents = [] }: { passages?: string; documents?: string[] } = {},
    now = new Date(),
): string {
    const {
        title,
        kind,
        markdown,
        history,
        request,
        quote,
        section,
        locked,
        files = [],
        unread = [],
    } = input;
    const language = languageOf(request);
    const earlier = history
        .slice(-HISTORY)
        .map(({ from, text }) => `${from === "person" ? "Person" : "You"}: ${clip(text, 2000)}`);
    return [
        ...backgroundText(input, { people: true }),
        "",
        `The document, a ${KIND_NAMES[kind]} titled "${title}":`,
        fenced("document", clip(markdown, DOCUMENT_MAX)),
        ...detailsText(input.details),
        ...questionsText(input.questions ?? []),
        `This kind can't go without: ${KIND_GUIDES[kind].checks}.`,
        ...(documents.length ? ["", ...documents] : []),
        ...(passages ? ["", "From the library, what may bear on the request:", passages] : []),
        ...(earlier.length ? ["", "Said before:", ...earlier] : []),
        ...(quote
            ? [
                  "",
                  `The request is about this passage${section ? ` of "${section}"` : ""}:`,
                  fenced("source", quote),
              ]
            : []),
        ...(!quote && section ? ["", `The person is reading "${section}".`] : []),
        ...(files.length
            ? [
                  "",
                  "The person gives these files with the request:",
                  ...files.map(({ name, href, markdown }) =>
                      fenced("file", clip(markdown, Math.floor(FILES_MAX / files.length)), {
                          name,
                          address: href,
                      }),
                  ),
              ]
            : []),
        ...(unread.length ? ["", `These files couldn't be read, say so: ${unread.join(", ")}.`] : []),
        ...(locked ? ["", "The document is approved and can't be changed: answer only."] : []),
        "",
        `Today is ${today(now)}. The request:`,
        request,
        ...(language
            ? ["", `The reply is in ${LANGUAGE[language]}; the new text, in the language of the document.`]
            : []),
    ].join("\n");
}

/** Answers a request about a document; what it proposes is returned, never applied. */
export async function assistDocument(
    run: Run,
    { draw, web }: { draw: Draw; web: WebSearch },
    input: AssistInput,
    {
        onText,
        onDraw,
        onEdit,
        ...options
    }: RunOptions & {
        onText?: (delta: string) => void;
        onDraw?: () => void;
        onEdit?: (edit: EditProposal) => void;
    } = {},
): Promise<Assisted> {
    const { markdown, request, quote, history, project, locked } = input;
    const look = new LookUp(input, LOOK_UPS, options);
    for (const known of [markdown, request, project.brief, ...history.map(({ text }) => text)])
        look.citations.allow(known);
    for (const { name, href, markdown } of input.files ?? []) {
        look.citations.add(href, name);
        look.citations.allowLinksOf(markdown);
        for (const figure of figuresIn(markdown)) look.figures.add(figure);
    }
    const images = new Illustrations(draw, input.images, IMAGES_AT_MOST, options);
    images.allow(markdown);
    const [passages, documents] = await Promise.all([
        look.gather([`${request} ${quote?.slice(0, 200) ?? ""}`], { most: 5, max: 1200 }),
        look.projectDocuments(),
    ]);

    const edits: EditProposal[] = [];
    const changes: QuestionChanges = { asked: [], settled: [] };
    const offers: Offer[] = [];
    let comparison: Comparison | null = null;
    const types = input.offers ?? [];
    let told = 0;
    const announced = (tool: AgentTool): AgentTool => ({
        ...tool,
        execute: async (...given) => {
            const made = await tool.execute(...given);
            for (; told < edits.length; told++) onEdit?.(edits[told]!);
            return made;
        },
    });
    let text = "";
    let reminded = false;
    const show = (piece: string) => {
        text += piece;
        onText?.(piece);
    };
    let reply = look.citations.stream(show);
    await run({
        ...options,
        systemPrompt: `${SYSTEM_PROMPT}\n\n# Buttons\n\n${offerRules(types)}`,
        prompt: assistPrompt(input, { passages, documents }),
        waiting: true,
        // A passage picked by hand says what to change: there is little to look for.
        thinking: quote && !input.files?.length ? "off" : "low",
        maxTokens: 16_000,
        timeoutMs: 420_000,
        maxCalls: 24,
        tools: [
            ...look.tools(),
            ...look.webTools(web, options),
            compareTool(markdown, look, (made) => (comparison = made)),
            ...(types.length
                ? [
                      offerTool(types, offers, {
                          look,
                          kind: input.kind,
                          settings: input.settings ?? {},
                          people: project.people,
                          questions: input.questions ?? [],
                          changes,
                      }),
                  ]
                : []),
            ...(locked
                ? []
                : [
                      announced(
                          proposeEditTool(markdown, edits, (added) =>
                              images.settle(look.citations.settle(added)),
                          ),
                      ),
                      announced(
                          proposeImageTool(
                              markdown,
                              edits,
                              images,
                              languageOf(markdown) ?? input.locale,
                              onDraw,
                          ),
                      ),
                      ...questionTools(input.questions ?? [], languageOf(request) ?? input.locale, changes),
                  ]),
        ],
        onReply() {
            reply.end();
            if (text && !/\s$/.test(text)) show("\n\n");
            reply = look.citations.stream(show);
        },
        onText: (delta) => reply.push(delta),
        followUp() {
            reply.end();
            if (text.trim() || reminded) return null;
            reminded = true;
            return "Write your reply to the person now.";
        },
    });
    reply.end();
    return {
        text: text.trim(),
        edits,
        offers,
        comparison,
        ...changes,
    };
}
