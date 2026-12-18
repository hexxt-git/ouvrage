import { createParts } from "@ui-sdk/react/primitive";
import { richText } from "../libs/rich-text";

/** Goes around an editor, so that agents can read and fill it like any field. */
export const RichTextRoot = createParts(richText, { root: "div" }).Root;
