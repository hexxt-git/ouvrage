import { defineTool } from "@earendil-works/pi-coding-agent";
import {
    ASSISTANT_REQUEST_MAX,
    DETAIL_IDS,
    detailGroups,
    documentDetailSchema,
    DOCUMENT_TITLE_MAX,
    EXPORT_FORMATS,
    SOURCE_TITLE_MAX,
    withDetail,
    type DetailId,
    type DocumentKind,
    type DocumentSettings,
    type ExportFormat,
    type Offer,
    type OfferType,
    type OpenOffer,
    type Person,
} from "@ouvrage/shared";
import { Type } from "typebox";
import { said, trimKeys, withoutNulls, type LookUp } from "../library-tools.js";
import type { ListedQuestion, QuestionChanges } from "./questions.js";

const OFFERS_AT_MOST = 3;
const CREATE_PROMPT_MAX = 4000;
const REASON_MAX = 300;

export const openSchema = {
    address: Type.String({ description: "The document's address, copied." }),
    prompt: Type.String({
        description:
            "The request, worded as the person would write it to the assistant there: complete, with the facts they gave.",
    }),
};

/** A document that exists, with a request to make there. What is wrong is thrown, for the model to correct. */
export async function openOffer(
    look: LookUp,
    { address = "", prompt = "", reason = "" }: { address?: string; prompt?: string; reason?: string },
): Promise<OpenOffer> {
    const document = await look.documentAt(address);
    if (!document)
        throw new Error(`There is no document at "${address}". Copy an address from a list or a passage.`);
    const { id, title, kind, project } = document;
    return {
        type: "open",
        document: { id, title, kind, project },
        prompt: look.citations.settle(prompt.trim()).slice(0, ASSISTANT_REQUEST_MAX),
        reason: look.citations.settle(reason.trim()).slice(0, REASON_MAX),
    };
}

const HOW: Record<OfferType, string> = {
    open: "open: goes to another document with a request written for them (`address`, `prompt`). For anything that has to change in another document: you can't change it from here.",
    create: "create: begins a new document of this project (`title`, and `prompt`: what it is for, with every fact that matters, as the person would say it).",
    submit: "submit: sends this document for review.",
    export: `export: downloads this document (\`format\`: ${EXPORT_FORMATS.join(", ")}).`,
    detail: `detail: fills in one detail of this document kept outside its text (\`field\`: ${DETAIL_IDS.join(", ")}; \`value\`, dates like 2027-01-15). Only with what they or the text said.`,
    note: "note: keeps a fact, a rule or a finding in the company's knowledge base (`title`, `markdown`, with its source).",
    send: "send: sends a question of the list to colleagues (`question`: its id; `people`: their addresses).",
};

export const offerRules = (types: OfferType[]) =>
    types.length
        ? `The person can press a button under your reply to do what you can't. Call offer_button when they ask for such a thing, or when it is plainly their next step; not otherwise, and three at most. Nothing happens until they press: never write that it is done, say what the button does in a few words.
${types.map((type) => `- ${HOW[type]}`).join("\n")}`
        : "There are none here.";

type Given = {
    type: string;
    address?: string;
    prompt?: string;
    title?: string;
    format?: string;
    field?: string;
    value?: string;
    markdown?: string;
    question?: string;
    people?: string[];
};

export function offerTool(
    types: OfferType[],
    offers: Offer[],
    {
        look,
        kind,
        settings,
        people,
        questions,
        changes,
    }: {
        look: LookUp;
        kind: DocumentKind;
        settings: DocumentSettings;
        people: Person[];
        questions: ListedQuestion[];
        changes: QuestionChanges;
    },
) {
    const needed = (text: string | undefined, name: string) => {
        if (!text?.trim()) throw new Error(`\`${name}\` is missing.`);
        return text.trim();
    };
    async function made(given: Given): Promise<Offer> {
        switch (given.type as OfferType) {
            case "open":
                return openOffer(look, { address: given.address, prompt: needed(given.prompt, "prompt") });
            case "create":
                return {
                    type: "create",
                    title: needed(given.title, "title").slice(0, DOCUMENT_TITLE_MAX),
                    prompt: look.citations.settle(needed(given.prompt, "prompt")).slice(0, CREATE_PROMPT_MAX),
                };
            case "submit":
                return { type: "submit" };
            case "export": {
                const format = EXPORT_FORMATS.find((own) => own === given.format) as ExportFormat | undefined;
                if (!format) throw new Error(`\`format\` is one of ${EXPORT_FORMATS.join(", ")}.`);
                return { type: "export", format };
            }
            case "detail": {
                const value = needed(given.value, "value");
                const ids = detailGroups(kind, settings).flatMap(({ fields }) => fields.map(({ id }) => id));
                const field = ids.find((id) => id === given.field) as DetailId | undefined;
                if (!field) throw new Error(`This document's details are ${ids.join(", ")}.`);
                if (
                    !documentDetailSchema.safeParse({ id: "x", field, value }).success ||
                    withDetail(settings, field, value)[field] !== value
                )
                    throw new Error(`"${value}" can't be the value of ${field}.`);
                if (settings[field] === value) throw new Error("It has this value already.");
                return { type: "detail", field, value };
            }
            case "note":
                return {
                    type: "note",
                    title: needed(given.title, "title").slice(0, SOURCE_TITLE_MAX),
                    markdown: look.citations.settle(needed(given.markdown, "markdown")).slice(0, 20_000),
                };
            case "send": {
                const open = [
                    ...questions.filter(({ status }) => status === "open").map(({ question }) => question),
                    ...changes.asked,
                ].filter(({ id }) => !changes.settled.some((own) => own.id === id));
                const question = open.find(({ id }) => id === given.question);
                if (!question)
                    throw new Error(
                        `\`question\` is the id of an open question: ${open.map(({ id }) => id).join(", ") || "there is none, add it first with ask_questions"}.`,
                    );
                const addresses = (given.people ?? []).map((address) =>
                    decodeURIComponent(address.replace(/^person:/, "")).toLowerCase(),
                );
                const to = people.filter(({ email }) => addresses.includes(email.toLowerCase()));
                if (!to.length)
                    throw new Error("`people` are addresses of people of the project, like person:….");
                return { type: "send", prompt: question.prompt, to };
            }
        }
    }
    return defineTool({
        name: "offer_button",
        label: "Offer a button",
        description: "Put a button under your reply for the person to press. Call it once per button.",
        parameters: Type.Object({
            type: Type.String({ description: types.join(", ") }),
            address: Type.Optional(openSchema.address),
            prompt: Type.Optional(openSchema.prompt),
            title: Type.Optional(Type.String()),
            format: Type.Optional(Type.String()),
            field: Type.Optional(Type.String()),
            value: Type.Optional(Type.String()),
            markdown: Type.Optional(Type.String()),
            question: Type.Optional(Type.String()),
            people: Type.Optional(Type.Array(Type.String())),
        }),
        prepareArguments: (given) => withoutNulls(trimKeys(given)),
        execute: async (_, given) => {
            if (!types.some((type) => type === given.type))
                throw new Error(`\`type\` is one of ${types.join(", ")}.`);
            if (offers.length >= OFFERS_AT_MOST) throw new Error("Three buttons are enough.");
            const offer = await made(given as Given);
            if (offers.some((own) => JSON.stringify(own) === JSON.stringify(offer)))
                throw new Error("This button is there already.");
            offers.push(offer);
            return said("The button is under your reply. Nothing is done until they press it.");
        },
    });
}
