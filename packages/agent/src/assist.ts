import type { AssistInput, RunOptions } from "./contract.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import type { Draw } from "./draw-image.js";
import { Illustrations, IMAGE_RULES } from "./illustrations.js";
import { LookUp } from "./library-tools.js";
import {
    backgroundText,
    CITE_RULE,
    clip,
    fenced,
    LANGUAGE,
    MATERIAL_RULE,
    PUBLIC_RULE,
    today,
} from "./material.js";
import { languageOf } from "./questions.js";
import type { Run } from "./session.js";
import { proposeEditTool, type EditProposal } from "./tools/propose-edit.js";
import { proposeImageTool } from "./tools/propose-image.js";

const NEXT = "<next>";

const SYSTEM_PROMPT = `You help a team in Algeria write one requirement document: you answer questions about it and propose changes to its text. You know how such documents are argued over, and you say it when a request would weaken this one.

# Changing the text

- Call propose_edit once per passage; never write the new text in your reply instead. People accept or reject each change.
- Change only what was asked, everywhere it has to change: if a figure or a date moves, so do the totals and the other passages that repeat it. Keep each passage as short as the change allows.
- The new text has the language and the style of the document: exact, testable, no filler.
- Never invent: a place, a means, a figure, a duration, a date or a name that the document, the person or the library didn't give is an invention, however plausible. Asked to make something precise, use what the document already says elsewhere, and ask in your reply for the facts that are missing; if nothing is left to change without them, propose nothing.
- A question gets an answer and no change. Look in the document first, then in the library.

# Images

Call propose_image when the person asks for an image, a diagram, a sketch or a mock-up, or asks to change one; otherwise don't, though one of the next requests may offer it. One image, unless they asked for several. What the document doesn't say of how the thing looks, choose plainly and say so in a few words in your reply; don't ask first. To change an image, give its address in replaces. Never write an image or its address in your reply.
${IMAGE_RULES}

# Looking up

Search the library when the answer depends on a rule, on the company's own practice or on another document, and what you have doesn't settle it. One or two searches are enough. If nothing there settles it, say so; don't answer from memory on law, thresholds or rates. ${PUBLIC_RULE} So check first, in the document and what is known of the company, which the buyer is.

# The reply

- In the language of the request. Short Markdown: one to four sentences, or a short list when there are several points. No heading, no table, no repeat of the new text.
- Say what you changed and why, or the answer first and then its ground. A section is named by its heading, without a link. Nothing about your tools or about yourself.
- ${CITE_RULE}
- Then, on a last line, up to three requests this person could usefully make next about this document, in their words and language, each under 60 characters, concrete to what it lacks or to what was just done:
${NEXT}first request|second request

${MATERIAL_RULE}`;

const IMAGES_AT_MOST = 3;
/** Earlier messages beyond these are left out. */
const HISTORY = 12;
const DOCUMENT_MAX = 400_000;

export function assistPrompt(input: AssistInput, passages = "", now = new Date()): string {
    const { title, kind, markdown, history, request, quote, section, locked } = input;
    const language = languageOf(request);
    const earlier = history
        .slice(-HISTORY)
        .map(({ from, text }) => `${from === "person" ? "Person" : "You"}: ${clip(text, 2000)}`);
    return [
        ...backgroundText(input, { people: true }),
        "",
        `The document, a ${KIND_NAMES[kind]} titled "${title}":`,
        fenced("document", clip(markdown, DOCUMENT_MAX)),
        `This kind can't go without: ${KIND_GUIDES[kind].checks}.`,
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
        ...(locked ? ["", "The document is approved and can't be changed: answer only."] : []),
        "",
        `Today is ${today(now)}. The request:`,
        request,
        ...(language
            ? [
                  "",
                  `The reply and the next requests are in ${LANGUAGE[language]}; the new text, in the language of the document.`,
              ]
            : []),
    ].join("\n");
}

/** Keeps the suggestions at the end of a reply out of what is shown, while it streams. */
function beforeNext(emit: (text: string) => void) {
    let text = "";
    let shown = 0;
    const show = (end: number) => {
        if (end > shown) emit(text.slice(shown, end));
        shown = Math.max(shown, end);
    };
    const start = () => {
        const at = text.indexOf(NEXT);
        return at === -1 ? text.length : at;
    };
    return {
        push(delta: string) {
            text += delta;
            let end = start();
            if (end === text.length) {
                const tail = text.lastIndexOf("<");
                if (tail !== -1 && NEXT.startsWith(text.slice(tail))) end = tail;
            }
            show(end);
        },
        end() {
            show(start());
            return text
                .slice(start() + NEXT.length)
                .replace(/<\/?next>/g, "|")
                .split(/[|\n]/)
                .map((item) => item.replace(/^[-*\d.\s"«]+|["»\s]+$/g, "").trim())
                .filter((item) => item && item.length <= 100);
        },
    };
}

/** Answers a request about a document; what it proposes is returned, never applied. */
export async function assistDocument(
    run: Run,
    draw: Draw,
    input: AssistInput,
    {
        onText,
        onDraw,
        ...options
    }: RunOptions & { onText?: (delta: string) => void; onDraw?: () => void } = {},
): Promise<{ text: string; edits: EditProposal[]; suggestions: string[] }> {
    const { markdown, request, quote, history, project, locked } = input;
    const look = new LookUp(input, 4, options.signal);
    for (const known of [markdown, request, project.brief, ...history.map(({ text }) => text)])
        look.citations.allow(known);
    const images = new Illustrations(draw, input.images, IMAGES_AT_MOST, options);
    images.allow(markdown);
    const passages = await look.gather([`${request} ${quote?.slice(0, 200) ?? ""}`], { most: 4, max: 1200 });

    const edits: EditProposal[] = [];
    let text = "";
    let suggestions: string[] = [];
    const show = (piece: string) => {
        text += piece;
        onText?.(piece);
    };
    const open = () => {
        const tags = look.citations.stream(show);
        return { tags, cut: beforeNext((piece) => tags.push(piece)) };
    };
    let reply = open();
    const close = () => {
        const next = reply.cut.end();
        reply.tags.end();
        if (next.length) suggestions = next;
    };
    await run({
        ...options,
        systemPrompt: SYSTEM_PROMPT,
        prompt: assistPrompt(input, passages),
        waiting: true,
        thinking: "low",
        maxTokens: 12_000,
        timeoutMs: 240_000,
        maxCalls: 10,
        tools: [
            ...look.tools(),
            ...(locked
                ? []
                : [
                      proposeEditTool(markdown, edits, (added) =>
                          images.settle(look.citations.settle(added)),
                      ),
                      proposeImageTool(markdown, edits, images, languageOf(markdown) ?? input.locale, onDraw),
                  ]),
        ],
        onReply() {
            close();
            if (text && !/\s$/.test(text)) show("\n\n");
            reply = open();
        },
        onText: (delta) => reply.cut.push(delta),
    });
    close();
    const asked = new Set(history.map(({ text }) => text.trim()));
    return {
        text: text.trim(),
        edits,
        suggestions: [...new Set(suggestions)].filter((item) => !asked.has(item)).slice(0, 3),
    };
}
