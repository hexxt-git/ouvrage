import { Fragment, useContext, type MouseEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { JSONContent } from "@tiptap/react";
import { tagTarget, type TagTarget } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import type { ImageAttrs } from "./image";
import { markdownReader } from "./content";
import { PreviewContext } from "./preview-context";
import { StoredImage } from "./stored-image";

type Drawing = {
    /** Inside something that is pressed itself, or that is hidden, links are only drawn as such. */
    links: boolean;
    /** Draws a run of text, given how many words come before it. */
    draw: (text: string, start: number) => ReactNode;
    /** How many words come before each run of text. */
    starts: Map<JSONContent, number>;
    /** The level of the largest heading, when headings are drawn as such; it becomes an `h2`. */
    topHeading?: number;
};

/** To the page of what is tagged, beside what is being read: an answer, a draft or a form would be lost otherwise. */
export function TargetLink({
    target,
    ...props
}: {
    target: TagTarget;
    className?: string;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    children: ReactNode;
}) {
    if (target.type === "project")
        return <Link to="/projects/$id" params={{ id: target.id }} target="_blank" {...props} />;
    if (target.type === "document")
        return (
            <Link
                to="/projects/$id/documents/$documentId"
                params={{ id: target.projectId, documentId: target.id }}
                target="_blank"
                {...props}
            />
        );
    if (target.type === "knowledge") {
        if (target.origin === "company")
            return <Link to="/knowledge/company/$id" params={{ id: target.id }} target="_blank" {...props} />;
        const [area, slug] = target.id.split("/");
        if (area && slug)
            return (
                <Link
                    to="/knowledge/ouvrage/$area/$slug"
                    params={{ area, slug }}
                    target="_blank"
                    {...props}
                />
            );
    }
    return <span className={props.className}>{props.children}</span>;
}

/** A document, a file or an entry is shown over the page; pressed with a key held, it opens a page as any link does. */
function Linked({ href, links, children }: { href: string; links: boolean; children: ReactNode }) {
    const preview = useContext(PreviewContext);
    const target = tagTarget(href);
    if (target && links && target.type !== "person")
        return (
            <TargetLink
                target={target}
                className="tag hover:underline"
                onClick={(event) => {
                    const { metaKey, ctrlKey, shiftKey, altKey } = event;
                    if (!preview || target.type === "project" || metaKey || ctrlKey || shiftKey || altKey)
                        return;
                    event.preventDefault();
                    preview(target);
                }}
            >
                {children}
            </TargetLink>
        );
    if (target) return <span className="tag">{children}</span>;
    return links && /^(https?|mailto):/i.test(href) ? (
        <a href={href} target="_blank" rel="noreferrer">
            {children}
        </a>
    ) : (
        <span className="underline underline-offset-3">{children}</span>
    );
}

const MARKS: Record<string, "strong" | "em" | "s" | "code"> = {
    bold: "strong",
    italic: "em",
    strike: "s",
    code: "code",
};

const inline = (nodes: JSONContent[] | undefined, { links, draw, starts }: Drawing): ReactNode =>
    nodes?.map((node, index) => {
        if (node.type === "hardBreak") return <br key={index} />;
        if (node.type === "image") return <StoredImage key={index} {...(node.attrs as ImageAttrs)} />;
        const drawn = (node.marks ?? []).reduce<ReactNode>(
            (inside, { type, attrs }) => {
                if (type === "link")
                    return (
                        <Linked href={String(attrs?.href ?? "")} links={links}>
                            {inside}
                        </Linked>
                    );
                const Mark = MARKS[type];
                return Mark ? <Mark>{inside}</Mark> : inside;
            },
            draw(node.text ?? "", starts.get(node) ?? 0),
        );
        return <Fragment key={index}>{drawn}</Fragment>;
    });

function block(node: JSONContent, key: number, drawing: Drawing): ReactNode {
    const children = () => node.content?.map((child, index) => block(child, index, drawing));
    switch (node.type) {
        case "paragraph":
            return <p key={key}>{inline(node.content, drawing)}</p>;
        case "heading":
            if (drawing.topHeading) {
                const depth = Number(node.attrs?.level ?? 1) - drawing.topHeading;
                const Heading = (["h2", "h3", "h4"] as const)[Math.min(depth, 2)]!;
                return <Heading key={key}>{inline(node.content, drawing)}</Heading>;
            }
            return (
                <p key={key} className="font-bold text-ink">
                    {inline(node.content, drawing)}
                </p>
            );
        case "bulletList":
        case "taskList":
            return <ul key={key}>{children()}</ul>;
        case "orderedList":
            return (
                <ol key={key} start={node.attrs?.start}>
                    {children()}
                </ol>
            );
        case "listItem":
        case "taskItem":
            return (
                <li key={key} className={cn(node.attrs?.checked && "text-muted line-through")}>
                    {children()}
                </li>
            );
        case "blockquote":
            return (
                <blockquote key={key} data-callout={node.attrs?.callout ?? undefined}>
                    {children()}
                </blockquote>
            );
        case "codeBlock":
            return (
                <pre key={key}>
                    <code>{node.content?.map(({ text }) => text).join("")}</code>
                </pre>
            );
        case "horizontalRule":
            return <hr key={key} className="border-line-strong" />;
        case "table":
            return (
                <div key={key} className="overflow-x-auto">
                    <table>
                        <tbody>{children()}</tbody>
                    </table>
                </div>
            );
        case "tableRow":
            return <tr key={key}>{children()}</tr>;
        case "tableHeader":
            return (
                <th key={key} scope="col" align={node.attrs?.align ?? undefined}>
                    {children()}
                </th>
            );
        case "tableCell":
            return (
                <td key={key} align={node.attrs?.align ?? undefined}>
                    {children()}
                </td>
            );
        default:
            return <Fragment key={key}>{children()}</Fragment>;
    }
}

function startsIn(nodes: JSONContent[]): Map<JSONContent, number> {
    const starts = new Map<JSONContent, number>();
    let words = 0;
    const walk = (node: JSONContent) => {
        if (node.text) {
            starts.set(node, words);
            words += node.text.split(/\s+/).filter(Boolean).length;
        }
        node.content?.forEach(walk);
    };
    nodes.forEach(walk);
    return starts;
}

const asIs = (text: string) => text;

const topHeadingOf = (nodes: JSONContent[]) =>
    nodes.reduce(
        (top, { type, attrs }) => (type === "heading" ? Math.min(top, Number(attrs?.level ?? 1)) : top),
        6,
    );

/** Markdown that is only shown. `page` is for a whole text to read, under a title of its own. */
export function RichTextView({
    markdown,
    links = true,
    draw = asIs,
    page = false,
    className,
}: {
    markdown: string;
    page?: boolean;
    className?: string;
} & Partial<Pick<Drawing, "links" | "draw">>) {
    const content = markdownReader.parse(markdown).content ?? [];
    const drawing: Drawing = {
        links,
        draw,
        starts: startsIn(content),
        topHeading: page ? topHeadingOf(content) : undefined,
    };
    return (
        <div className={cn("rich-text wrap-anywhere", page && "rich-text-page", className)}>
            <div className="shown">{content.map((node, index) => block(node, index, drawing))}</div>
        </div>
    );
}

const linesIn = (node: JSONContent): JSONContent[][] =>
    node.type === "paragraph" || node.type === "heading" || node.type === "codeBlock"
        ? [node.content ?? []]
        : (node.content ?? []).flatMap(linesIn);

const ON_ONE_LINE: Drawing = { links: false, draw: asIs, starts: new Map() };

/** Markdown on one line, with its marks and tags but nothing to press. */
export function RichTextLine({ markdown }: { markdown: string }) {
    return linesIn(markdownReader.parse(markdown)).map((line, index) => (
        <Fragment key={index}>
            {index > 0 && " "}
            {inline(
                line.map((node) => (node.type === "hardBreak" ? { type: "text", text: " " } : node)),
                ON_ONE_LINE,
            )}
        </Fragment>
    ));
}
