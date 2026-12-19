import { useTranslation } from "react-i18next";
import type { ProposedEdit } from "@ouvrage/shared";

/** The headings of the highest level there is, without their marks. */
function headingsIn(markdown: string): string[] {
    const found = [...markdown.matchAll(/^(#{1,6})\s+(.+?)\s*#*$/gm)].map(([, marks, text]) => ({
        level: marks!.length,
        text: text!.replace(/\*\*|__|`/g, ""),
    }));
    const top = Math.min(...found.map(({ level }) => level));
    return found.filter(({ level }) => level === top).map(({ text }) => text);
}

/** What a proposed change is called: the sections it adds, or the one it adds to or changes. */
export function useChangeName() {
    const { t, i18n } = useTranslation();
    return ({ section, before, after, image }: ProposedEdit) => {
        const place = section || t("editor.untitled");
        if (before || image) return place;
        const unescaped = { interpolation: { escapeValue: false } };
        const added = headingsIn(after);
        if (!added.length) return t("editor.addsTo", { section: place, ...unescaped });
        const names = new Intl.ListFormat(i18n.resolvedLanguage).format(added);
        return t("editor.adds", { names, ...unescaped });
    };
}
