import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Button } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { foldHostsOf, toggleSection, useFoldable } from "./folds";

/** Beside each heading, what folds its section away. */
export function FoldToggles({ editor }: { editor: Editor }) {
    const { t } = useTranslation();
    const sections = useFoldable(editor);
    const store = foldHostsOf(editor);
    const hosts = useSyncExternalStore(store.subscribe, store.read);
    return sections.map(({ id, text, shut }) => {
        const host = hosts.get(id);
        const name = text || t("editor.untitled");
        return (
            host &&
            createPortal(
                <Button
                    aria-expanded={!shut}
                    aria-label={t(shut ? "editor.folds.open" : "editor.folds.close", { name })}
                    title={t(shut ? "editor.folds.openHint" : "editor.folds.closeHint")}
                    // The outline has them for the keyboard; here they would stand between the text and the next field.
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => toggleSection(editor, id)}
                    className="fold-toggle"
                >
                    <Icon name="chevron-down" className={cn("transition-transform", shut && "-rotate-90")} />
                </Button>,
                host,
                id,
            )
        );
    });
}
