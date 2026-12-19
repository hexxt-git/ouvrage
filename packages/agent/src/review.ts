import type { ReviewInput, RunOptions } from "./contract.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import { LookUp } from "./library-tools.js";
import {
    backgroundText,
    clip,
    detailsText,
    editedText,
    fenced,
    IDENTITY,
    MATERIAL_RULE,
    preparedText,
    saidText,
    share,
    today,
} from "./material.js";
import { locate, plain, sectionsOf } from "./sections.js";
import type { Run } from "./session.js";
import { ISSUE_RULES, issuesText, issueTools, type IssueChanges } from "./tools/issues.js";

const OTHERS_MAX = 240_000;

const SYSTEM_PROMPT = `${IDENTITY}

Right now nobody asks you anything: people are writing, and you read along to keep the list of issues true. What you write outside the tools is not seen: only call them, and stop. Doing nothing is right when nothing changed for the list.

# The list of issues

${ISSUE_RULES}

Write in the language of the document.

${MATERIAL_RULE}`;

function reviewPrompt(input: ReviewInput, passages: string, now = new Date()): string {
    const { document, others, issues, changed, history = [] } = input;
    const guide = KIND_GUIDES[document.kind];
    const lengths = share(
        others.map(({ markdown }) => markdown.length),
        OTHERS_MAX,
    );
    return [
        ...backgroundText(input),
        ...(others.length ? ["", "The other documents of the project:"] : []),
        ...others.map(({ id, title, kind, markdown }, index) =>
            fenced("source", clip(markdown, lengths[index]!), { address: id, title, kind: KIND_NAMES[kind] }),
        ),
        ...(passages ? ["", "From the library:", passages] : []),
        "",
        `The document, a ${KIND_NAMES[document.kind]} titled "${document.title}":`,
        fenced("document", document.markdown),
        "",
        ...detailsText(document.details),
        `This kind can't go without: ${guide.checks}.`,
        ...preparedText(input.prepared),
        ...saidText(history),
        ...issuesText(issues),
        "",
        `Today is ${today(now)}.`,
        ...(changed
            ? [
                  "You have read this document before. Since then, only this changed:",
                  ...editedText(changed),
                  "Most changes settle nothing. Clear an open issue only when the very words that changed settle it, whatever you think of it otherwise. Then report only what is surely wrong in those passages, or between them and the rest. Someone may still be in the middle of writing them: leave alone what is merely unfinished.",
              ]
            : [
                  "Read all of it. Clear the open issues that no longer hold, and report what isn't in the list.",
              ]),
    ].join("\n");
}

/** Reads a document nobody asked about, and says what that changes in its list of issues. */
export async function reviewDocument(
    run: Run,
    input: ReviewInput,
    options: RunOptions = {},
): Promise<IssueChanges> {
    const { document, issues, others, changed, quick } = input;
    const changes: IssueChanges = { found: [], cleared: [] };
    const sections = sectionsOf(document.markdown);
    if (!sections.length) return changes;
    const look = new LookUp(input, quick ? 1 : 4, options);
    look.citations.allow(document.markdown);
    const passages = await look.gather(
        changed
            ? changed
                  .slice(0, 4)
                  .map(({ heading }) => `${heading.replace(/^[\d.]+\s*/, "")} ${document.title}`)
            : [
                  `${document.title} ${KIND_GUIDES[document.kind].checks}`,
                  ...sections
                      .filter(({ level }) => level === 2)
                      .slice(0, 12)
                      .map(({ heading }) => `${heading.replace(/^[\d.]+\s*/, "")} ${document.title}`),
              ],
        { most: changed ? 4 : 10, max: 1200 },
    );
    let reported = false;
    let reminded = false;
    await run({
        ...options,
        systemPrompt: SYSTEM_PROMPT,
        prompt: reviewPrompt(input, passages),
        waiting: true,
        // Thinking makes it five times longer: it is for the first reading, and for one that was asked for.
        thinking: quick ? "off" : "low",
        maxTokens: quick ? 4_000 : 16_000,
        timeoutMs: quick ? 60_000 : 180_000,
        maxCalls: quick ? 6 : 11,
        tools: [
            ...(quick ? [] : look.tools()),
            ...issueTools(
                {
                    markdown: document.markdown,
                    others,
                    issues,
                    edited: changed,
                    settle: (text) => look.citations.settle(text),
                },
                changes,
                () => (reported = true),
            ),
        ],
        followUp(cut) {
            // Out of room isn't a sound document.
            if (!cut || reported || changes.cleared.length) return null;
            if (reminded) throw new Error("the model reported nothing");
            reminded = true;
            return "You ran out of room. Call `report_issues` now with what you found, or stop if there is nothing.";
        },
    });
    // What it wrote itself and people accepted is settled, unless it contradicts something: finding fault with it at
    // once would never end.
    if (quick) {
        const own = (input.accepted ?? []).flatMap((text) => text.split("\n").map(plain));
        changes.found = changes.found.filter(
            ({ category, quote }) => category === "contradiction" || !quote || locate(own, quote) === null,
        );
    }
    return changes;
}
