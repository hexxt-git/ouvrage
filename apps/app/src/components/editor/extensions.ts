import { Placeholder } from "@tiptap/extensions";
import { Clipboard } from "@/components/common/rich-text/clipboard";
import { documentContent } from "@/components/common/rich-text/content";
import { DocumentMarkdownExtension } from "@/components/common/rich-text/document-markdown";
import { Image } from "@/components/common/rich-text/image";
import { TypedMarkdown } from "@/components/common/rich-text/typed-markdown";
import { i18n } from "@/i18n";
import { BlockKeys } from "./block-moves";
import { FindExtension } from "./find";
import { FoldExtension } from "./folds";
import { ImageUploads } from "./image-uploads";
import { EditableImage } from "./image-view";
import { ReviewExtension } from "./review";
import { TableKeys, TableShape } from "./table-commands";

const PLACEHOLDERS: Record<string, "title" | "heading"> = {
    1: "title",
    2: "heading",
    3: "heading",
    4: "heading",
};

export const editorExtensions = [
    ...documentContent.map((extension) => (extension === Image ? EditableImage : extension)),
    DocumentMarkdownExtension,
    Placeholder.configure({
        includeChildren: true,
        placeholder: ({ node }) =>
            i18n.t(
                `editor.placeholders.${node.type.name === "heading" ? PLACEHOLDERS[node.attrs.level]! : "line"}`,
            ),
    }),
    Clipboard,
    TypedMarkdown,
    TableShape,
    TableKeys,
    ImageUploads,
    ReviewExtension,
    FoldExtension,
    FindExtension,
    BlockKeys,
];
