import type { ExportInput } from "./input.js";
import { oneLine, TAG_MARK } from "./text.js";

const TAG_LINK = /\[((?:\\.|[^\]\\])*)\]\((?:person|project|document|knowledge):[^)\s]*\)/g;

const IMAGE = /(!\[(?:\\.|[^\]\\])*\]\()(?=\/api\/images\/)/g;

/**
 * The text as it was written, with its title, and without the tags' addresses, which lead nowhere outside the app.
 * Images keep theirs, in full: it opens for the members of the workspace.
 */
export function toMarkdown({
    markdown,
    title,
    origin = "",
}: Pick<ExportInput, "markdown" | "title" | "origin">) {
    const text = markdown
        .trim()
        .replace(IMAGE, (start) => start + origin)
        .replace(TAG_LINK, (_, tag: string, at: number, whole: string) => {
            const label = tag.replace(TAG_MARK, "");
            const before = whole.slice(whole.lastIndexOf("\n", at) + 1, at);
            const insideBold = before.split("**").length % 2 === 0;
            return insideBold ? label : `**${label}**`;
        });
    const heading = /^#\s/.test(text) ? "" : `# ${oneLine(title)}\n\n`;
    return `${heading}${text}`.trimEnd() + "\n";
}
