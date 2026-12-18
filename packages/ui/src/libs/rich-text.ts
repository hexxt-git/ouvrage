import { createChange, definePrimitive, type ChangeDetails } from "@ui-sdk/core";

export type RichTextOptions = {
    value: string;
    onValueChange?: (value: string, details: ChangeDetails<"set">) => void;
};

/** What ui-sdk and agents see of a field whose text an editor of its own holds. */
export const richText = definePrimitive({
    name: "rich-text",
    options: { value: "string", onValueChange: "callback" },
    controlled: ["value"],
    state: (options: RichTextOptions) => ({ value: options.value }),
    sync: (options) => ({ value: options.value }),
    api: (context) => {
        const change = createChange(context);
        return { setValue: (value: string) => change("value", value, { reason: "set" }) };
    },
    slots: (slot) => ({ root: slot({ role: "group" }) }),
    agent: { actions: ["setValue"] },
});
