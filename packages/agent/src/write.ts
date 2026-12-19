import type { DocumentKind, DraftPreviewSection, Locale } from "@ouvrage/shared";
import type { ImageShelf, InterviewSoFar, RunOptions } from "./contract.js";
import type { Draw } from "./draw-image.js";
import { figuresIn, unfounded } from "./figures.js";
import {
    drawRequests,
    Illustrations,
    IMAGE_RULES,
    REQUEST_FORM,
    withoutRequests,
    withPlaceholders,
} from "./illustrations.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import { LookUp } from "./library-tools.js";
import {
    answersText,
    backgroundText,
    CITE_RULE,
    fenced,
    filesText,
    LANGUAGE,
    MATERIAL_RULE,
    PUBLIC_RULE,
    today,
} from "./material.js";
import { AgentNotConfiguredError } from "./config.js";
import { slug } from "./questions.js";
import type { Run } from "./session.js";
import type { WebSearch } from "./web-search.js";

export type WriteInput = InterviewSoFar & {
    title: string;
    kind: DocumentKind;
    previous: DraftPreviewSection[] | null;
    /** Somebody waits for it. */
    waiting?: boolean;
    images: ImageShelf;
};

const IMAGES_AT_MOST = 3;
const FILES_MAX = 200_000;
const SAME = "[same]";

const OPEN: Record<Locale, string> = { en: "To be specified:", fr: "À préciser :" };

const SYSTEM_PROMPT = `You write requirement documents for organisations in Algeria: documents that are signed, put out to tender and argued over. You write one from an interview. A lawyer, a technician and a bidder will each read it looking for what is missing or can be read two ways.

# Substance

- Everything specific comes from the answers, the brief and the files: quantities, names, places, dates, amounts, percentages, models, people. Use all of it, exactly; nothing that was answered may be missing.
- Never invent a fact, a figure, a deadline, a rate, a standard or a name, not even a usual one. Where the document needs something nobody gave, write an open question on a line of its own, where the value would be: a quote block starting with the words given below, in bold, then what has to be decided and, when the material helps, the options. One per missing thing, at most 3 in a section. Skipped questions and those waiting for a colleague are such open questions.
- A requirement says who must do what, how much, by when, and how it is checked. One per sentence, with "must" ("doit" in French). No "if possible", "as soon as possible", "appropriate", "modern", "quality", "etc.".
- A choice that commits the parties and that nobody made (how prices are set, a ceiling, a place, a court) is an open question too, not a requirement.
- What got zero points, a zero share or was rejected doesn't appear.
- Turn answers into requirements, don't report them: never "the client indicated" or "according to the interview". A preference ("cheaper to run rather than to buy") becomes what it entails for the reader.
- What follows by itself from the answers is worth writing: totals, a table of lots, the consequence of a date, the proof that goes with a requirement. What would be a new commitment is an open question.
- Figures agree everywhere. Add up quantities and instalments. Say each thing once, in the section where it belongs.
- A budget stays out of a document bidders read: never give it there, nor write that it exists.
- Follow the company's rules. Where the library gives a rule that applies, apply it and cite it in the sentence it supports. Keep to what the passage says, and to passages about this very thing: a rule for radio equipment says nothing on trucks. ${PUBLIC_RULE} When nobody said which the buyer is, that is an open question. ${CITE_RULE}

# Form

- Plain, formal, exact. Short sentences and paragraphs. No introduction to the document itself, no summary at the end, no flattery, no bold for emphasis.
- When the company's rules ask for numbers, each requirement is a paragraph or an item that starts with its own: "EX-01. Le fournisseur doit…" in a French document, "REQ-01. The supplier must…" in an English one. One series through the whole document, each number once. Open questions, tables and sentences that explain have none.
- Tables for quantities, deliverables, instalments, criteria, who does what. Lists for things of the same kind. No table for what one sentence says, nor for rows that only differ by a date. \`###\` inside a section only when it is long.
- 8 to 13 sections, in the order this kind has, leaving out what doesn't concern this case. A short section is fine.

# Images

A document about works, a building, a place, a made object, a screen or a process of several steps has one or two images, three at most: what is to be built or delivered as a scene, in the section that describes it; the steps as a drawing, in the section that sets them. A purchase of ordinary goods, a study or a service has none. When the answers ask for images or refuse them, do that.
${IMAGE_RULES}
${REQUEST_FORM}
An image the draft already has is a line like ![caption](address): when you rewrite its section, copy that line exactly, and ask for another only if the answers now contradict it.

# Output

Only the document, in Markdown. Each section starts with a line like
## Heading {#id}
with an unnumbered heading (numbers are added later) and an id of one or two English words. Refer to another section by its heading. Nothing before the first heading, and no title.

When there is a draft already, it has been read: keep its ids, headings and order, and change only what the new answers change. For a section that stays as it is, write its heading line, then ${SAME} alone under it. Rewrite a section only if an answer adds, changes or contradicts something in it, or settles one of its open questions; then keep the sentences that still hold.

${MATERIAL_RULE}`;

function writePrompt(input: WriteInput, passages: string, now = new Date()): string {
    const { kind, title, locale, files, asked, previous, needs } = input;
    const guide = KIND_GUIDES[kind];
    return [
        `Write the ${KIND_NAMES[kind]} titled "${title}", in ${LANGUAGE[locale]}.`,
        `Open questions start with **${OPEN[locale]}**`,
        "",
        "Its usual parts:",
        guide.parts,
        `It must not go without: ${guide.checks}.`,
        ...(needs.length
            ? [
                  `What was judged essential: ${needs.map(({ label, status }) => `${label} (${status})`).join("; ")}.`,
              ]
            : []),
        "",
        ...backgroundText(input),
        ...filesText(files, FILES_MAX),
        ...(passages ? ["", "From the library:", passages] : []),
        "",
        "The interview:",
        answersText(asked, input.remarks),
        ...(previous?.length
            ? [
                  "",
                  "The draft before the latest answers:",
                  fenced(
                      "draft",
                      previous
                          .map(({ id, heading, markdown }) => `## ${heading} {#${id}}\n${markdown}`)
                          .join("\n\n"),
                  ),
              ]
            : []),
        "",
        `Today is ${today(now)}. Write the document now, from its first heading.`,
    ].join("\n");
}

const HEADING = /^##\s+(.+?)\s*(?:\{#([^}]+)\})?\s*$/;

/** Cuts a document into its sections while it is being written. */
class SectionReader {
    /** An open question stands out even when the model forgets the quote mark. */
    static readonly open = /^(?!>)(\*\*(?:À préciser|To be specified)\s?:\*\*)/gm;
    readonly sections: DraftPreviewSection[] = [];
    #line = "";
    #open: { id: string; heading: string; lines: string[] } | null = null;
    #previous: DraftPreviewSection[];
    #settle: (markdown: string) => string;
    #onSection: ((section: DraftPreviewSection) => void) | undefined;

    constructor(
        previous: DraftPreviewSection[] | null,
        settle: (markdown: string) => string,
        onSection?: (section: DraftPreviewSection) => void,
    ) {
        this.#previous = previous ?? [];
        this.#settle = settle;
        this.#onSection = onSection;
    }

    push(delta: string) {
        const lines = (this.#line + delta).split("\n");
        this.#line = lines.pop()!;
        for (const line of lines) this.#read(line);
    }

    /** The reply is over. A section cut short is dropped. */
    end(cut = false) {
        if (!cut) {
            if (this.#line) this.#read(this.#line);
            this.#close();
        }
        this.#line = "";
        this.#open = null;
    }

    #read(line: string) {
        const [, named, id] = HEADING.exec(line) ?? [];
        if (!named) {
            this.#open?.lines.push(line.replace(/^(#{1,6}\s.*?)\s*\{#[^}]*\}\s*$/, "$1"));
            return;
        }
        this.#close();
        const heading = named
            .replace(/\*\*/g, "")
            .replace(/^(?:article\s+)?\d+(?:\.\d+)*\s*[.:)–—-]\s*/i, "")
            .trim();
        const known = this.#previous.find(
            (section) => section.id === id || (!id && section.heading === heading),
        );
        this.#open = { id: known?.id ?? id ?? slug(heading), heading, lines: [] };
    }

    #close() {
        if (!this.#open) return;
        const { id, heading, lines } = this.#open;
        this.#open = null;
        const before = this.#previous.find((section) => section.id === id);
        const text = lines.join("\n").trim();
        const same = text === SAME || text.startsWith(`${SAME}\n`) || text === SAME.slice(1, -1);
        if (same && !before) return;
        const section = same
            ? before!
            : {
                  id,
                  heading,
                  markdown: this.#settle(text.replaceAll(SAME, "").trim()).replace(
                      SectionReader.open,
                      "> $1",
                  ),
              };
        const at = this.sections.findIndex((own) => own.id === id);
        if (at === -1) this.sections.push(section);
        else this.sections[at] = section;
        this.#onSection?.(section);
    }
}

/** A section's few words on what it looks for, for each kind. */
const RULES_ON: Record<DocumentKind, Record<Locale, string>> = {
    cdc: {
        fr: "cahier des charges contenu garanties pénalités réception paiement critères",
        en: "cahier des charges contents guarantees penalties acceptance payment criteria",
    },
    tdr: {
        fr: "termes de référence livrables profil validation mission",
        en: "terms of reference deliverables profile approval mission",
    },
    prd: {
        fr: "exigences produit critères d'acceptation données personnelles",
        en: "product requirements acceptance criteria personal data",
    },
    brd: {
        fr: "expression des besoins objectifs mesurables priorités",
        en: "business requirements measurable goals priorities",
    },
    srs: {
        fr: "spécification logiciel exigences testables hébergement sécurité données personnelles",
        en: "software specification testable requirements hosting security personal data",
    },
    frd: {
        fr: "spécifications fonctionnelles règles de gestion droits d'accès",
        en: "functional specification business rules access rights",
    },
    other: { fr: "exigences vérifiables", en: "testable requirements" },
};

export async function writeDocument(
    run: Run,
    { draw, web }: { draw: Draw; web: WebSearch },
    input: WriteInput,
    { onSection, ...options }: RunOptions & { onSection?: (section: DraftPreviewSection) => void } = {},
): Promise<DraftPreviewSection[]> {
    const { kind, locale, title, asked, needs, project, previous } = input;
    const look = new LookUp(input, 8, options);
    const remarks = input.remarks ?? [];
    for (const text of [project.brief, ...asked.map(({ answer }) => answer?.text ?? ""), ...remarks])
        look.citations.allow(text);
    for (const { markdown } of previous ?? []) look.citations.allow(markdown);
    const passages = await look.gather(
        [
            `${title} ${project.brief.slice(0, 200)}`,
            RULES_ON[kind][locale],
            ...needs.slice(0, 8).map(({ label }) => `${label} ${title}`),
        ],
        { most: 10, max: 1400 },
    );

    const images = new Illustrations(draw, input.images, IMAGES_AT_MOST, options);
    for (const { markdown } of previous ?? []) images.allow(markdown);
    const read = () =>
        new SectionReader(
            previous,
            (markdown) => images.settle(look.citations.settle(markdown)),
            onSection &&
                ((section) => onSection({ ...section, markdown: withPlaceholders(section.markdown) })),
        );
    let reader = read();
    const given = new Set(
        figuresIn(
            [
                title,
                project.name,
                project.brief,
                ...input.company.rules,
                ...asked.map(({ question, answer }) => (answer ? `${question.prompt}\n${answer.text}` : "")),
                ...remarks,
                ...input.files.map(({ markdown }) => markdown),
                ...(previous ?? []).map(({ markdown }) => markdown),
            ].join("\n"),
        ),
    );
    let continued = 0;
    let checked = false;
    const write = (waiting?: boolean) =>
        run({
            ...options,
            systemPrompt: SYSTEM_PROMPT,
            prompt: writePrompt(input, passages),
            waiting,
            thinking: "low",
            maxTokens: 24_000,
            timeoutMs: 300_000,
            maxCalls: 16,
            tools: [...look.tools(), ...look.webTools(web, options)],
            // What came before a look-up or a failure is an unfinished section.
            onReply: () => reader.end(true),
            onText: (delta) => reader.push(delta),
            followUp(cut) {
                reader.end(cut);
                const last = reader.sections.at(-1);
                if (cut && last && continued++ < 2)
                    return `You were cut off after the section "${last.heading}". Go on with the next one, from its heading line.`;
                if (!last && !continued++) return "Write the document now, from its first heading.";
                if (checked) return null;
                checked = true;
                const found = reader.sections.flatMap(({ id, heading, markdown }) =>
                    unfounded(withoutRequests(markdown), given, look.figures).map(({ passage, figures }) => ({
                        id,
                        line: `- ${figures.join(", ")} in "${heading}" {#${id}}: ${passage.slice(0, 300)}`,
                    })),
                );
                if (!found.length) return null;
                return [
                    "These figures are in none of the answers, and no passage is cited for them:",
                    ...found.slice(0, 20).map(({ line }) => line),
                    "Keep one only if it follows from the answers by arithmetic, or cite the passage it comes from. Otherwise it was invented: put an open question in its place. Write again, whole, each section you change, from its heading line with its {#id}, and no other. If nothing changes, reply with the word none.",
                ].join("\n");
            },
        });
    try {
        await write(input.waiting);
    } catch (error) {
        options.signal?.throwIfAborted();
        if (error instanceof AgentNotConfiguredError) throw error;
        // The whole of it was there: only its second look is lost.
        if (!checked) {
            reader = read();
            continued = 0;
            await write(true);
        }
    }
    if (!reader.sections.length) throw new Error("the model wrote no section");
    return Promise.all(
        reader.sections.map(async (section) => {
            if (withoutRequests(section.markdown) === section.markdown) return section;
            const markdown = await drawRequests(section.markdown, images, locale, options.signal);
            const drawn = { ...section, markdown };
            onSection?.(drawn);
            return drawn;
        }),
    );
}
