import { useTranslation } from "react-i18next";
import { READABLE_FILES } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { FileInputTrigger } from "@ouvrage/ui/file-input";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { Musing } from "@/components/common/musing";
import { RichText } from "@/components/common/rich-text/rich-text";
import { fileTypes } from "./inputs/files-input";
import { AnswerBar, UsedFile } from "./question-parts";
import type { Answering } from "./use-answering";

const titleClass = "text-[1.75rem] leading-9 font-bold tracking-[-0.02em] text-balance text-ink";
const noteClass = "text-[15px] leading-5.5 font-medium text-pretty text-muted";

/** The first step, alone in the middle of the page: what is needed, in words or from files. */
export function Opening({ answering }: { answering: Answering }) {
    const { t } = useTranslation();
    const { asked, interview, value, change, incomplete, headingId, given } = answering;
    if (given) return <GivenFiles answering={answering} given={given} />;
    const { prompt, help, input } = asked!;
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-6">
            <div className="flex flex-col items-center gap-1.5 text-center font-display">
                <h2 id={headingId} className={titleClass}>
                    {prompt}
                </h2>
                {interview.note ? (
                    <p
                        role="status"
                        className="max-w-128 text-[15px] leading-5.5 font-medium text-balance text-ink"
                    >
                        {interview.note}
                    </p>
                ) : (
                    <p className={noteClass}>{help}</p>
                )}
            </div>
            <div data-answer="" className="flex flex-col gap-3">
                <UsedFile answering={answering} />
                <div className="rounded-card border border-line-strong bg-surface transition-colors focus-within:border-ring/50">
                    <RichText
                        bare
                        bar
                        labelledBy={headingId}
                        placeholder={input.type === "longText" ? input.placeholder : undefined}
                        value={value as string}
                        onValueChange={change}
                        className="max-h-88 min-h-44"
                    />
                    {incomplete && (
                        <p role="alert" className="px-5 font-display text-sm font-medium text-danger">
                            {t("interview.incompleteFirst")}
                        </p>
                    )}
                    <AnswerBar answering={answering} className="p-3" />
                </div>
                <FileInputTrigger
                    variant="ghost"
                    className="h-auto w-full justify-start gap-4 rounded-card border border-dashed border-graphite/35 px-5 py-4 text-start tracking-normal whitespace-normal hover:border-graphite hover:bg-hover"
                >
                    <Icon name="upload" className="size-6 shrink-0 text-ink" />
                    <span className="flex min-w-0 flex-col">
                        <span className="text-[15px] leading-5.5 font-semibold text-ink">
                            {t("interview.files.start")}
                        </span>
                        <span className="text-sm leading-5 font-medium text-muted">
                            {t(interview.scripted ? "interview.files.startHint" : "interview.import.hint", {
                                types: fileTypes(READABLE_FILES, t),
                            })}
                        </span>
                    </span>
                </FileInputTrigger>
            </div>
        </section>
    );
}

/** Files were given before anything else. The agent tells what they are; it only asks when it can't. */
function GivenFiles({
    answering: { takeGiven, dropGiven, uploading, importing },
    given: { files, sorting },
}: {
    answering: Answering;
    given: NonNullable<Answering["given"]>;
}) {
    const { t, i18n } = useTranslation();
    const { start, current, failed } = importing;
    const part = uploading?.part ?? null;
    const count = files.length;
    const names = files.map(({ name }) => name).join(", ");
    const unescaped = { interpolation: { escapeValue: false } };

    if (current || sorting)
        return (
            <section aria-busy="true" className="flex flex-col items-center gap-1.5 text-center font-display">
                <h2 className={titleClass}>
                    {t(current ? "interview.import.busy" : "interview.import.sorting", { count })}
                </h2>
                <p className="max-w-full truncate text-[15px] leading-5.5 font-medium text-ink-soft">
                    {current ?? names}
                </p>
                {part !== null && part < 1 ? (
                    <p role="status" className={`${noteClass} pt-3 tabular-nums`}>
                        {t("interview.files.one.uploading", {
                            part: new Intl.NumberFormat(i18n.resolvedLanguage, {
                                style: "percent",
                                maximumFractionDigits: 0,
                            }).format(part),
                        })}
                    </p>
                ) : !current ? (
                    <Musing about="look" label={t("interview.import.sortingBody")} className="pt-3" />
                ) : (
                    <>
                        <Musing about="look" label={t("interview.import.reading")} className="pt-3" />
                        <p className={`${noteClass} max-w-112 pt-3`}>{t("interview.import.leave")}</p>
                    </>
                )}
                {!current && (
                    <Button variant="ghost" className="mt-3" onClick={dropGiven}>
                        {t("common.cancel")}
                    </Button>
                )}
            </section>
        );
    return (
        <section className="flex flex-col gap-6 font-display">
            <div className="flex flex-col items-center gap-1.5 text-center">
                <h2 className={titleClass}>{t("interview.import.title", { count })}</h2>
                <p className="line-clamp-2 max-w-full text-[15px] leading-5.5 font-medium wrap-anywhere text-ink-soft">
                    {names}
                </p>
            </div>
            {failed && (
                <p role="alert" className="text-center text-sm font-medium text-pretty text-danger">
                    {t(failed.unread ? "interview.import.unread" : "interview.import.failed", {
                        name: failed.name,
                        ...unescaped,
                    })}
                </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
                <Way
                    icon="document-text"
                    title={t("interview.import.keep", { count })}
                    body={t("interview.import.keepBody")}
                    onPress={() => void start(files)}
                />
                <Way
                    icon="chat"
                    title={t("interview.import.use", { count })}
                    body={t("interview.import.useBody")}
                    onPress={takeGiven}
                />
            </div>
            <Button variant="ghost" className="self-center" onClick={dropGiven}>
                {t("interview.import.back")}
            </Button>
        </section>
    );
}

function Way({
    icon,
    title,
    body,
    onPress,
}: {
    icon: IconName;
    title: string;
    body: string;
    onPress: () => void;
}) {
    return (
        <BaseButton
            onClick={onPress}
            className="flex cursor-pointer flex-col items-start gap-1 rounded-card border border-line-strong bg-surface p-5 dark:bg-raised text-start outline-none transition-colors hover:border-graphite hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
            <Icon name={icon} className="mb-2 size-6 text-ink" />
            <span className="text-base leading-6 font-semibold text-ink">{title}</span>
            <span className="text-sm leading-5 font-medium text-pretty text-muted">{body}</span>
        </BaseButton>
    );
}
