import { Type } from "typebox";
import { defineTool } from "@earendil-works/pi-coding-agent";

export type DraftSection = { heading: string; body: string };

/** The draft lives in memory: the caller decides whether any of it is kept. */
export const saveSectionTool = (draft: DraftSection[], onSection?: (section: DraftSection) => void) =>
    defineTool({
        name: "save_section",
        label: "Save section",
        description:
            "Save one section of the document. Saving a heading that already exists replaces that section.",
        parameters: Type.Object({
            heading: Type.String({ description: "The section's heading, without numbering." }),
            body: Type.String({ description: "The section's content, in Markdown." }),
        }),
        execute: async (_, { heading, body }) => {
            const section = { heading: heading.trim(), body: body.trim() };
            if (!section.heading) throw new Error("A section needs a heading.");
            const existing = draft.findIndex((item) => item.heading === section.heading);
            if (existing === -1) draft.push(section);
            else draft[existing] = section;
            onSection?.(section);
            return {
                content: [
                    {
                        type: "text" as const,
                        text:
                            existing === -1
                                ? `Saved "${section.heading}".`
                                : `Replaced "${section.heading}".`,
                    },
                ],
                details: { sections: draft.length },
            };
        },
    });
