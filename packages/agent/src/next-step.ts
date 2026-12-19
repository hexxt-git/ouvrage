import { defineTool } from "@earendil-works/pi-coding-agent";
import {
    DOCUMENT_KINDS,
    DOCUMENT_TITLE_MAX,
    type DocumentKind,
    type Interview,
    type Locale,
} from "@ouvrage/shared";
import { Type } from "typebox";
import type { InterviewSoFar, NextStep, RunOptions } from "./contract.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import { LookUp, said, trimKeys, withoutNulls } from "./library-tools.js";
import {
    answersText,
    backgroundText,
    EFFORT_RULE,
    filesText,
    LANGUAGE,
    MATERIAL_RULE,
    today,
} from "./material.js";
import { buildQuestion, questionSchema, Refused, slug } from "./questions.js";
import type { Run } from "./session.js";
import { openOffer, openSchema } from "./tools/offer.js";
import type { WebSearch } from "./web-search.js";

/** Questions asked before the interview ends, whatever the model thinks is missing. */
const QUESTIONS_MAX = 16;
const QUESTIONS_AIM = 13;
/** Below this, stopping while a need has nothing at all is refused. */
const QUESTIONS_LEAST = 7;
const KIND_AFTER = 3;
/** Fewer answers than this, short and without a file, are never enough, whatever the needs are said to be. */
const ANSWERS_LEAST = 3;
const SHORT = 600;
/** Statements to check come once there is something to state. */
const PROPOSALS_AFTER = 6;
const PROPOSALS_MAX = 2;
const FILES_MAX = 60_000;
const REFUSALS_MAX = 4;
const NEEDS_MAX = 12;
const QUERY_FROM_FILE = 300;
const NOTE_MAX = 300;

const OPENING: Record<Locale, { prompt: string; help: string; placeholder: string }> = {
    en: {
        prompt: "What do you need?",
        help: "Say it as you would to a colleague. Rough is fine: the next questions fill the gaps.",
        placeholder: "What you want to buy, build or change, for whom, and what is wrong today…",
    },
    fr: {
        prompt: "De quoi avez-vous besoin ?",
        help: "Dites-le comme à un collègue. Même approximatif : les questions suivantes préciseront.",
        placeholder:
            "Ce que vous voulez acheter, construire ou changer, pour qui, et ce qui ne va pas aujourd'hui…",
    },
};

const SYSTEM_PROMPT = `You are a senior business analyst in Algeria. You interview someone who needs a requirement document, so that a colleague can write it without asking anything more. They know their trade; they don't know how such documents are made. You choose each question from what they already said, as an expert would, and you call \`decide\` once with the result.

# What it is about

- What the person says they need, and the files they give, say what this document is about. The project's brief is only background: when they speak of something else, follow them, never the brief, and take nothing for this document from it.
- When the need or a file is plainly about another project than this one, ask that before anything else, with a choice that names both: which one is this document for?
- \`existing\`: when a document in the lists or the passages already is the one they need, or an older version of it, or they say they want to change one, give its address, the request to make there worded as they would, and in \`reason\` one sentence to them that names it and says why. A button takes them to it; they may also go on here. Never for a document that is only alike, nor for one offered before.

# An answer that answers nothing

- "Not sure", "test", a few random letters, a joke, or words that fit any project leave you with nothing to ask from. Then don't ask another question: give \`unanswered\`, with the id of that question and, in \`note\`, one friendly sentence to them on the one or two things that would be enough, without examples taken from the project. It goes back to them as they left it.
- Only when nothing can be done with it: a short, clumsy or partial answer is an answer, and you ask for the rest. Someone who says plainly that they don't know yet, on any question but the first, has answered: leave that point open and go on.

# Looking up

${EFFORT_RULE} Most questions need none of it: look up when what you find would change the question, its options or their hints.

# The question

- Ask the one thing that now matters most: what changes the most in the document, or what a bidder, a developer or a judge would otherwise argue about. Early questions settle the kind of document and how things will be done; later ones the details. Take a need nobody touched before going deeper into one that is partly known.
- First what the thing must be and do, for whom and where; only then contract matters like payment, penalties and warranty, which take two or three questions in all.
- One subject per question. Two things joined by "and" are two questions.
- Make it about their case: name their trucks, beds, branches, sites. A question that would fit any project is a bad question.
- Plain words, short sentences, correct spelling with every accent, polite form ("vous" in French). At most 15 words. No jargon and no acronym they didn't use first; explain a choice by what it means for them.
- Never ask what the project, the brief, the answers, a file or the library already says. Never ask again for what was skipped or sent to a colleague, in other words either. A skipped point will be left open in the document.
- Whether the buyer is public or private changes the rules of a purchase: if nothing says it, ask early. Rules of public procurement aren't proposed to a private company.
- Facts about their situation are theirs to give. What the law or good practice settles isn't a question: put it in \`proposals\` for them to confirm, when it matters.
- \`help\` is one short line: how to answer, or what the answer decides. Don't repeat the question, and don't explain how the input works.

# The input

Pick what makes the answer quickest to give, and vary: a good interview hardly uses \`text\`.

- choice: the likely answers are known from what they said, their files, or the very thing they asked for. Offer only what was hinted at: never a tour of what the project could need, nor of the kinds of documents. When nothing points to the options, ask with longText. 2 to 6 options, fewer rather than more, that exclude each other (or \`multiple\`), each with a \`hint\` saying what it entails. \`other\` true when your list may miss one; never write an "Other" or "I don't know" option yourself: they can skip. A hint says what the choice leads to, never that it is usual, recommended or required, unless the library says so. A question that yes or no would answer is a choice whose options are the real answers: "Yes, backups included", "Only the reports", "No".
- quantities: several kinds of a thing and how many of each. \`suggestions\` are 3 to 6 kinds likely in their case; \`total\` only if they gave it.
- amount: one number or a range: money, time, size, capacity. \`min\` and \`max\` wide enough around what is plausible, \`step\` fitting them. Money in DZD, as "millions DZD" when large. \`per\` when a count is known and the share speaks to them.
- timeline: when 2 to 6 steps happen, all at once. \`milestones\` are their names, like "Contract signed". From this month on.
- shares: something split into parts that make a whole: criteria out of 100 points, payment instalments in %.
- ranking: what comes first among 3 to 6 things.
- matrix: who does what: 4 to 8 duties against 2 to 4 parties.
- proposals: 3 to 6 statements you would write by yourself, precise enough to be wrong, to be kept, corrected or dropped. Once, near the end, for usual requirements nobody mentioned. Never a fact about them that they didn't give.
- chips: a list of short names: places, systems, trades. Give suggestions that fit their case.
- files: when a document they surely have would answer better than they can (plan, list of equipment, former contract). Once at most.
- text: one short fact that no other input takes. longText: something to tell, like how the work is done today.

\`suggestion\` fills the answer in. Give one only when something in the material or in an earlier answer supports it, and say in \`reason\` what: "From your order of criteria", "The brief speaks of 12 sites". The source must give the value itself: knowing which instalments there are doesn't tell how much each is. Usual values you happen to know are not a source. Without a source, leave it out.

# The rest of \`decide\`

- kind: null while the answers don't settle it, and above all while the question you ask now could change it; settled by the third answer at the latest. Who makes the thing settles most of it: an outside company to be chosen means cdc, or tdr for a study or advice, whatever is bought, software included; prd, srs and frd are for teams that build by themselves. Change it as soon as an answer contradicts it.
- title: the name of the document, short and specific, as on its cover page. From the first answer on.
- needs: what this document can't do without, 6 to 9 of them, in the order of the document, each with a short label of 2 to 5 words. Give them all with the kind; take them from what the kind requires, the company's rules and the library, adapted to the case. After that give only those whose status changes. A detail belongs to a need that exists; a new one only for a subject nobody foresaw. status: missing (nothing known), partial (something a reader can't do without is still open), covered (it can be written, even if details are left), gone (no longer applies). Ids never change.
- dropped: ids of answered questions that a later or changed answer made pointless: the thing they were about no longer exists in this project. Usually empty. An answer that is merely less important stays.
- question: null when a colleague could write the document with what is there. Don't go on for details a reader wouldn't miss. 8 to 14 questions make a good interview, fewer when files or long answers say a lot.

${MATERIAL_RULE}`;

/** Documents have French names here, which draws the model into French whatever the interview is held in. */
const spokenIn = (locale: Locale) =>
    `This interview is held in ${LANGUAGE[locale]}. The title, the needs, the question, its help, options, hints, items and reason are all in ${LANGUAGE[locale]}, even when the material is in another language.`;

const kindsText = () =>
    DOCUMENT_KINDS.map((kind) => `- ${kind}, ${KIND_NAMES[kind]}: when ${KIND_GUIDES[kind].when}.`).join(
        "\n",
    );

function nextStepPrompt(
    input: InterviewSoFar,
    { passages, documents }: { passages: string; documents: string[] },
    now = new Date(),
): string {
    const { asked, kind, title, needs, files, locale } = input;
    const count = asked.length;
    return [
        ...backgroundText(input),
        ...filesText(files, FILES_MAX),
        ...documents,
        ...(passages ? ["", "From the library, what may bear on this:", passages] : []),
        "",
        ...(kind
            ? [
                  `The document is a ${KIND_NAMES[kind]} (${kind}). To settle for one: ${KIND_GUIDES[kind].settle}.`,
                  `It can't go without: ${KIND_GUIDES[kind].checks}.`,
              ]
            : ["The kind of document isn't settled. The kinds:", kindsText()]),
        ...(title ? [`Title so far: ${title}`] : []),
        ...(needs.length
            ? ["Needs so far:", ...needs.map(({ id, label, status }) => `- ${id} (${label}): ${status}`)]
            : []),
        "",
        `What was asked, in order, the latest last (${count}):`,
        answersText(asked, input.remarks),
        "",
        `Today is ${today(now)}. Write everything people read in ${LANGUAGE[locale]}.`,
        input.enough || count >= QUESTIONS_MAX
            ? "The interview is over: `question` must be null. Update the rest."
            : count >= QUESTIONS_AIM
              ? `${count} questions were asked: \`question\` is null, unless a need that is still missing was never asked about.`
              : `This is question ${count + 1}. Inputs used so far: ${asked.map(({ question }) => question.input.type).join(", ")}. Prefer one that hasn't been used, if it fits as well.`,
        `Call \`decide\`, in ${LANGUAGE[locale]}.`,
    ].join("\n");
}

const STATUSES = ["missing", "partial", "covered"] as const;

const decision = Type.Object({
    title: Type.Optional(Type.String()),
    kind: Type.Optional(
        Type.String({ description: `One of ${DOCUMENT_KINDS.join(", ")}; leave out while unknown.` }),
    ),
    needs: Type.Optional(
        Type.Array(
            Type.Object({
                id: Type.String({ description: "One or two English words in kebab-case." }),
                label: Type.Optional(Type.String()),
                status: Type.String({ description: "missing, partial, covered or gone" }),
            }),
        ),
    ),
    dropped: Type.Optional(Type.Array(Type.String())),
    question: Type.Optional(questionSchema),
    existing: Type.Optional(Type.Object({ ...openSchema, reason: Type.String() })),
    unanswered: Type.Optional(Type.Object({ question: Type.String(), note: Type.String() })),
});

type Decision = {
    title?: string;
    kind?: string;
    needs?: { id: string; label?: string; status: string }[];
    dropped?: string[];
    question?: Parameters<typeof buildQuestion>[0];
    existing?: { address: string; prompt: string; reason: string };
    unanswered?: { question: string; note: string };
};

/** The needs after what changed, those known keeping their place and their id. */
function mergeNeeds(before: Interview["needs"], changes: Decision["needs"] = []): Interview["needs"] {
    const needs = before.map((need) => ({ ...need }));
    for (const change of changes) {
        const id = before.some((need) => need.id === change.id) ? change.id : slug(change.id);
        const at = needs.findIndex((need) => need.id === id);
        if (change.status === "gone") {
            if (at !== -1) needs.splice(at, 1);
            continue;
        }
        const status = STATUSES.find((own) => own === change.status);
        if (!status)
            throw new Refused(`"${change.status}" isn't a status: missing, partial, covered or gone.`);
        const label = change.label?.trim().slice(0, 60);
        if (at !== -1) needs[at] = { ...needs[at]!, status };
        else if (!id || !label) throw new Refused(`The new need "${change.id}" needs an id and a label.`);
        else if (needs.length >= NEEDS_MAX)
            throw new Refused(`There are ${needs.length} needs already: put "${label}" under one of them.`);
        else needs.push({ id, label, status });
    }
    return needs;
}

/** What the model decided as the app takes it. `Refused` says what is wrong with it. */
function settleStep(
    decided: Decision,
    input: InterviewSoFar,
    { now = new Date(), lenient = false }: { now?: Date; lenient?: boolean } = {},
): NextStep {
    const { asked } = input;
    if (decided.unanswered && !lenient && !input.enough) {
        const { question: questionId, note } = decided.unanswered;
        const step = asked.find(({ question }) => question.id === questionId);
        if (step?.status !== "answered")
            throw new Refused(`"${questionId}" isn't the id of a question they answered.`);
        if (input.kept?.includes(questionId))
            throw new Refused(
                "That question can't be put again: make do with the answer, and ask another one.",
            );
        if (!note.trim()) throw new Refused("`note` is empty.");
        const { title, kind, needs } = input;
        return {
            title,
            kind,
            needs,
            dropped: [],
            question: null,
            again: { questionId, note: note.trim().slice(0, NOTE_MAX) },
        };
    }
    const kind = (decided.kind?.trim() || input.kind) as DocumentKind | null;
    if (kind && !DOCUMENT_KINDS.includes(kind))
        throw new Refused(`"${kind}" isn't a kind: ${DOCUMENT_KINDS.join(", ")}.`);
    const answered = asked.filter(({ status }) => status === "answered");
    if (!kind && (input.enough || asked.length >= KIND_AFTER))
        throw new Refused(
            "The kind must be settled now. Choose the closest one, and give the needs with it.",
        );
    const needs = kind ? mergeNeeds(input.needs, decided.needs) : [];
    if (kind && !input.needs.length && needs.length < 3)
        throw new Refused("Give all the needs of this kind of document, 6 to 9 of them.");
    const dropped = (decided.dropped ?? []).filter((id) =>
        answered.some(({ question }) => question.id === id),
    );
    const over = input.enough || asked.length >= QUESTIONS_MAX;
    if (!decided.question && !over) {
        const open = needs.filter(({ status }) => status === "missing");
        if (!kind) throw new Refused("The kind isn't settled: ask what settles it.");
        const said = answered.reduce((length, { answer }) => length + (answer?.text.length ?? 0), 0);
        if (asked.length < ANSWERS_LEAST && !input.files.length && said < SHORT)
            throw new Refused("It is too early to stop: too little was said to write from. Ask a question.");
        // A need whose question was skipped or sent away stays missing, and must not be asked again.
        const untouched = open.filter(({ id }) => !asked.some(({ question }) => question.needId === id));
        if (asked.length < QUESTIONS_LEAST && untouched.length)
            throw new Refused(
                `It is too early to stop: nothing is known on ${untouched.map(({ id }) => id).join(", ")}.`,
            );
    }
    const { question } = decided;
    if (question && !over && !lenient) {
        const type = question.input.type;
        const before = asked.filter((step) => step.question.input.type === type).length;
        if (type === "proposals" && (asked.length < PROPOSALS_AFTER || before >= PROPOSALS_MAX))
            throw new Refused(
                before
                    ? "Enough was proposed: ask something else, or stop."
                    : "It is too early for proposals: ask for facts first.",
            );
    }
    // From here on only a need nobody asked about is worth one more question.
    const enough =
        asked.length >= QUESTIONS_AIM &&
        !asked.every((step) => step.question.needId !== question?.need) &&
        needs.find(({ id }) => id === question?.need)?.status !== "missing";
    // The need is only a hint of what the question is for: it isn't worth failing over.
    const unnamed = lenient && question && !needs.some(({ id }) => id === question.need);
    return {
        title: decided.title?.trim().slice(0, DOCUMENT_TITLE_MAX) || input.title,
        kind,
        needs,
        dropped: [...new Set(dropped)],
        question:
            !decided.question || over || enough
                ? null
                : buildQuestion(decided.question, {
                      taken: asked.map(({ question }) => question),
                      needs: unnamed ? [] : needs.map(({ id }) => id),
                      locale: input.locale,
                      now,
                  }),
    };
}

/** After several refusals: the question is asked with a plain field, if it is one at all. */
function salvaged(decided: Decision, input: InterviewSoFar): NextStep | null {
    const { question } = decided;
    if (!question) return null;
    try {
        return settleStep(
            { ...decided, question: { ...question, input: { type: "longText" }, suggestion: undefined } },
            input,
            { lenient: true },
        );
    } catch (error) {
        if (error instanceof Refused) return null;
        throw error;
    }
}

const firstStep = (locale: Locale): NextStep => {
    const { prompt, help, placeholder } = OPENING[locale];
    return {
        title: null,
        kind: null,
        needs: [],
        dropped: [],
        question: { id: "need", prompt, help, input: { type: "longText", placeholder } },
    };
};

/** What to look up before asking: the need at first, then what is still open. */
function queriesFor({ asked, kind, title, needs, project, files }: InterviewSoFar): string[] {
    // Any file says more of what it is about than the brief of a project it may not even belong to.
    const need = asked[0]?.answer?.text ?? files[0]?.markdown.slice(0, QUERY_FROM_FILE) ?? project.brief;
    const latest = asked.at(-1)!;
    const open = needs.filter(({ status }) => status !== "covered").map(({ label }) => label);
    const about = title ?? need.slice(0, 200);
    return [
        kind ? `${about} ${open.slice(0, 2).join(" ")}` : need,
        ...(asked.length > 1 ? [`${latest.question.prompt} ${latest.answer?.text ?? ""}`] : []),
    ];
}

export async function nextStep(
    run: Run,
    web: WebSearch,
    input: InterviewSoFar,
    options: RunOptions = {},
): Promise<NextStep> {
    if (!input.asked.length) return firstStep(input.locale);
    const look = new LookUp(input, 8, options);
    const [passages, documents] = await Promise.all([
        look.gather(queriesFor(input), { most: 6, max: 900 }),
        look.projectDocuments(),
    ]);
    /** One that can't be opened, or was offered before, is left out: the question matters more. */
    const offerOf = async ({ existing }: Decision) => {
        const offer = existing && (await openOffer(look, existing).catch(() => null));
        return offer && !input.offered?.includes(offer.document.id) ? offer : null;
    };

    let step: NextStep | null = null;
    let refusals = 0;
    let reminded = false;
    await run({
        ...options,
        systemPrompt: `${SYSTEM_PROMPT}\n\n${spokenIn(input.locale)}`,
        prompt: nextStepPrompt(input, { passages, documents }),
        waiting: true,
        thinking: "low",
        maxTokens: 6000,
        timeoutMs: 150_000,
        maxCalls: 14,
        tools: [
            ...look.tools(),
            ...look.webTools(web, options),
            defineTool({
                name: "decide",
                label: "Decide the next question",
                description:
                    "Give the next question and what the answers settle. Call it once; it ends your turn.",
                parameters: decision,
                // Without it keys come out mangled now and then, and a question with them.
                constrainedSampling: { type: "json_schema", strict: "prefer" },
                prepareArguments: (given) => withoutNulls(trimKeys(given)),
                execute: async (_, given) => {
                    try {
                        step = {
                            ...settleStep(given as Decision, input),
                            offer: await offerOf(given as Decision),
                        };
                    } catch (error) {
                        if (!(error instanceof Refused)) throw error;
                        if (++refusals >= REFUSALS_MAX) {
                            step = salvaged(given as Decision, input);
                            return { ...said("Done."), terminate: true };
                        }
                        throw new Error(
                            `${error.message} Correct it and call decide again, with everything.`,
                        );
                    }
                    return { ...said("Done."), terminate: true };
                },
            }),
        ],
        followUp() {
            if (step || reminded || refusals >= REFUSALS_MAX) return null;
            reminded = true;
            return "Call `decide` now.";
        },
    });
    if (!step) throw new Error("the model gave no valid question");
    return step;
}
