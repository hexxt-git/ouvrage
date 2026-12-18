import { Type } from "typebox";
import { defineTool } from "@earendil-works/pi-coding-agent";
import type { Locale } from "@ouvrage/shared";
import { IMAGE_SHAPES, type ImageShape } from "../draw-image.js";
import type { Illustrations } from "../illustrations.js";
import { findSections, headingText, sectionsOf } from "../sections.js";
import type { EditProposal } from "./propose-edit.js";

/** Draws an image and proposes it, like any other change. `onDraw` says that the wait has begun. */
export const proposeImageTool = (
    markdown: string,
    edits: EditProposal[],
    images: Illustrations,
    language: Locale,
    onDraw?: () => void,
) => {
    const sections = sectionsOf(markdown);
    return defineTool({
        name: "propose_image",
        label: "Propose image",
        description:
            "Draw an image and propose it for the document: at the end of a section, or in the place of an image that is already there. People see it and accept or reject it. Takes about ten seconds.",
        parameters: Type.Object({
            section: Type.String({
                description: "The heading the image comes under, as it is written: the most precise one.",
            }),
            kind: Type.Union([Type.Literal("scene"), Type.Literal("drawing")]),
            shape: Type.Union(
                (Object.keys(IMAGE_SHAPES) as ImageShape[]).map((shape) => Type.Literal(shape)),
            ),
            caption: Type.String({ description: "What it shows, in the language of the document." }),
            description: Type.String({
                description:
                    "The image in full, in English. When it changes an existing one, only what has to change.",
            }),
            replaces: Type.Optional(
                Type.String({
                    description:
                        "The address of the image of the document it is made from and takes the place of. Leave it out for a new one.",
                }),
            ),
        }),
        execute: async (_, { section, replaces, ...request }) => {
            const [found] = findSections(sections, section);
            if (!found)
                throw new Error(
                    `No heading reads "${headingText(section)}". The headings are: ${sections.map((item) => item.heading).join("; ")}.`,
                );
            const from = replaces?.trim() || undefined;
            if (from && !markdown.includes(`](${from}`))
                throw new Error("No image of the document has this address.");
            if (from && edits.some((edit) => edit.image === from))
                throw new Error("You already proposed another image in its place.");
            onDraw?.();
            const after = await images.make({ ...request, ...(from && { from }) }, language);
            edits.push({ section: found.heading, before: "", after, ...(from && { image: from }) });
            return {
                content: [{ type: "text" as const, text: "Drawn and proposed." }],
                details: { edits: edits.length },
            };
        },
    });
};
