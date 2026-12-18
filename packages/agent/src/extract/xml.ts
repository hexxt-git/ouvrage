import { strFromU8, unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { UnreadableFileError, UNPACKED_MAX } from "./types.js";

/** Names lose their prefix: `w:p` is `p`, `r:id` is `id` unless another attribute has that name. */
export type Node = { name: string; attributes: Record<string, string>; children: Node[]; text: string };

const local = (name: string) => name.slice(name.indexOf(":") + 1);

function parseXml(xml: string): Node {
    const root: Node = { name: "", attributes: {}, children: [], text: "" };
    const open = [root];
    const parser = new SaxesParser({ xmlns: false });
    parser.on("error", (error) => {
        throw new UnreadableFileError(`the file is damaged: ${error.message}`);
    });
    parser.on("opentag", ({ name, attributes }) => {
        const own: Record<string, string> = {};
        for (const [key, value] of Object.entries(attributes as Record<string, string>))
            own[local(key)] ??= value;
        const node: Node = { name: local(name), attributes: own, children: [], text: "" };
        open.at(-1)!.children.push(node);
        open.push(node);
    });
    parser.on("text", (text) => void (open.at(-1)!.text += text));
    parser.on("cdata", (text) => void (open.at(-1)!.text += text));
    parser.on("closetag", () => void open.pop());
    parser.write(xml).close();
    return root;
}

export const child = (node: Node | undefined, name: string) =>
    node?.children.find((own) => own.name === name);
export const childrenOf = (node: Node | undefined, name: string) =>
    node?.children.filter((own) => own.name === name) ?? [];
export function* descendants(node: Node | undefined, name: string): Generator<Node> {
    for (const own of node?.children ?? []) {
        if (own.name === name) yield own;
        yield* descendants(own, name);
    }
}

/** The parts of an Office file that `wanted` accepts. */
export function unpack(bytes: Uint8Array, wanted: (name: string) => boolean): Record<string, Uint8Array> {
    let total = 0;
    try {
        return unzipSync(bytes, {
            filter: ({ name, originalSize }) => {
                if (!wanted(name)) return false;
                total += originalSize;
                if (total > UNPACKED_MAX)
                    throw new UnreadableFileError("the file is too large once unpacked");
                return true;
            },
        });
    } catch (error) {
        if (error instanceof UnreadableFileError) throw error;
        throw new UnreadableFileError("the file is damaged");
    }
}

export const xmlOf = (parts: Record<string, Uint8Array>, name: string) =>
    parts[name] && parseXml(strFromU8(parts[name]));

/** Where the relations of a part lead, by id. */
export function relations(parts: Record<string, Uint8Array>, folder: string, part: string) {
    const root = child(xmlOf(parts, `${folder}/_rels/${part}.rels`), "Relationships");
    return new Map(
        childrenOf(root, "Relationship").map(({ attributes: { Id = "", Target = "" } }) => [
            Id,
            Target.startsWith("/") ? Target.slice(1) : `${folder}/${Target}`,
        ]),
    );
}

const cell = (text: string) =>
    text
        .trim()
        .replace(/\s*\n\s*/g, "<br>")
        .replaceAll("|", "\\|");

/** Rows as a Markdown table, the first one as its header. */
export function markdownTable(rows: string[][]): string {
    const width = Math.max(...rows.map(({ length }) => length));
    const line = (row: string[]) =>
        `| ${Array.from({ length: width }, (_, at) => cell(row[at] ?? "")).join(" | ")} |`;
    return [line(rows[0]!), `|${" --- |".repeat(width)}`, ...rows.slice(1).map(line)].join("\n");
}
