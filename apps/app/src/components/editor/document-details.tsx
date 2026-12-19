import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    detailChoices,
    detailGroups,
    type DetailField,
    type DetailId,
    type DocumentDetails,
} from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { DatePicker } from "@ouvrage/ui/date-picker";
import { Field, FieldLabel } from "@ouvrage/ui/field";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { POPUP_GAP } from "@ouvrage/ui/popup";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { localeOf } from "@/i18n";
import type { Desk } from "./use-desk";

const DATE_LOCALES = { en: "en-GB", fr: "fr" };

/** The strip is taller than its buttons: what opens stands clear of the strip's edge. */
const UNDER_STRIP = POPUP_GAP + 8;

const chipClass = buttonClass(
    "ghost",
    "md",
    "h-8 max-w-72 shrink-0 justify-start gap-1.5 px-2.5 text-sm tracking-normal focus-visible:ring-inset focus-visible:ring-offset-0 data-open:bg-hover",
);

/** A setting as it is read; null when it isn't filled in. */
export function useShownDetail({ details, project }: Pick<DocumentDetails, "details" | "project">) {
    const { t, i18n } = useTranslation();
    return (id: DetailId): string | null => {
        const value = details[id];
        if (id === "client") return value ?? (project.client || null);
        if (!value) return null;
        if (id === "buyer") return t(`editor.details.buyers.${value as "private"}`);
        if (id === "procedure") return t(`editor.details.procedures.${value as "open"}`);
        if (id === "dueOn")
            return new Intl.DateTimeFormat(DATE_LOCALES[localeOf(i18n.resolvedLanguage)], {
                dateStyle: "medium",
            }).format(new Date(`${value}T12:00`));
        return value;
    };
}

/** Between whom the document is and what is settled about it, over the text; each is changed where it stands. */
export function DetailsStrip({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const shown = useShownDetail(desk.document);
    const { kind, details } = desk.document;
    const groups = detailGroups(kind, details);
    const pinned = groups.flatMap(({ fields }) => fields).filter((field) => field.pinned);
    return (
        <>
            <div className="relative flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] max-md:invisible">
                {pinned.map((field) => {
                    const value = shown(field.id);
                    return (
                        <Popover key={field.id}>
                            <PopoverTrigger className={chipClass}>
                                <span className="shrink-0 font-medium text-muted">
                                    {t(`editor.details.fields.${field.label}`)}
                                </span>
                                <span className={cn("truncate", !value && "font-medium text-muted")}>
                                    {value ??
                                        t(
                                            field.id === "contractor"
                                                ? "editor.details.notChosen"
                                                : "editor.details.notSet",
                                        )}
                                </span>
                            </PopoverTrigger>
                            <PopoverContent
                                align="start"
                                sideOffset={UNDER_STRIP}
                                aria-label={t(`editor.details.fields.${field.label}`)}
                                className="w-80 p-4"
                            >
                                <Setting desk={desk} field={field} />
                            </PopoverContent>
                        </Popover>
                    );
                })}
            </div>
            <Popover>
                <PopoverTrigger className={cn(chipClass, "text-ink-soft")}>
                    {t("editor.details.all")}
                    <Icon name="chevron-down" className="size-3.5" />
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    sideOffset={UNDER_STRIP}
                    aria-label={t("editor.details.title")}
                    className="max-h-(--available-height) w-160 max-w-[calc(100vw-2rem)] overflow-y-auto px-6 py-5"
                >
                    <p className="mb-5 text-sm leading-5 font-medium text-pretty text-ink-soft">
                        {t("editor.details.lede")}
                    </p>
                    <div className="flex flex-col gap-5">
                        {groups.map(({ id, fields }) => (
                            <section key={id} className="border-t border-table-line pt-4">
                                <h3 className="mb-3.5 text-[15px] leading-5 font-bold text-ink">
                                    {t(`editor.details.groups.${id}`)}
                                </h3>
                                <div className="grid grid-cols-2 items-start gap-x-4 gap-y-4 max-md:grid-cols-1">
                                    {fields.map((field) => (
                                        <Setting key={field.id} desk={desk} field={field} />
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                </PopoverContent>
            </Popover>
        </>
    );
}

function Setting({ desk, field: { id, label } }: { desk: Desk; field: DetailField }) {
    const { t, i18n } = useTranslation();
    const { document, editable, setDetail } = desk;
    const { details, project } = document;
    const name = t(`editor.details.fields.${label}`);
    const choices = detailChoices(id, details);
    const value = details[id] ?? "";
    const hint =
        id === "budget"
            ? t("editor.details.budgetHint")
            : id === "client" && project.client
              ? t("editor.details.clientHint")
              : null;
    const nameOf = (choice: string) =>
        choice === ""
            ? t("editor.details.notSet")
            : id === "buyer"
              ? t(`editor.details.buyers.${choice as "private"}`)
              : t(`editor.details.procedures.${choice as "open"}`);
    if (choices)
        return (
            <div className="flex min-w-0 flex-col gap-1.5">
                <span aria-hidden="true" className="text-sm font-semibold text-ink">
                    {name}
                </span>
                <Select
                    value={value}
                    onValueChange={(next) => setDetail(id, String(next ?? ""))}
                    disabled={!editable}
                >
                    <SelectTrigger aria-label={name} className="h-10 px-3 text-sm">
                        <SelectValue>{nameOf(value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {["", ...choices].map((choice) => (
                            <SelectItem key={choice} value={choice}>
                                {nameOf(choice)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        );
    return (
        <Field className="min-w-0 gap-1.5">
            <FieldLabel className="text-sm">{name}</FieldLabel>
            {id === "dueOn" ? (
                <DatePicker
                    value={value || null}
                    onValueChange={(next) => setDetail(id, next ?? "")}
                    disabled={!editable}
                    // The day first, as people write dates here.
                    locale={DATE_LOCALES[localeOf(i18n.resolvedLanguage)]}
                    clearLabel={t("editor.details.clearDate")}
                />
            ) : (
                <Written
                    value={value}
                    placeholder={id === "client" ? project.client : undefined}
                    disabled={!editable}
                    onSave={(next) => setDetail(id, next)}
                />
            )}
            {hint && <p className="text-[13px] leading-4.5 font-medium text-pretty text-muted">{hint}</p>}
        </Field>
    );
}

/** Saved as the field is left, or as the window it is in closes. */
function Written({
    value,
    onSave,
    ...props
}: {
    value: string;
    placeholder: string | undefined;
    disabled: boolean;
    onSave: (value: string) => void;
}) {
    const [typed, setTyped] = useState(value);
    const unsaved = useRef<string | null>(null);
    function save() {
        const next = unsaved.current?.trim();
        unsaved.current = null;
        if (next !== undefined && next !== value) onSave(next);
    }
    const leave = useEffectEvent(save);
    useEffect(() => () => leave(), []);
    return (
        <Input
            {...props}
            value={typed}
            maxLength={200}
            onValueChange={(next) => {
                unsaved.current = next;
                setTyped(next);
            }}
            onBlur={save}
            onKeyDown={(event) => event.key === "Enter" && save()}
            className="h-10 px-3 text-sm"
        />
    );
}
