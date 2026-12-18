import { useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import type { SiteCard } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Musing, MusingMark } from "@/components/common/musing";
import { RichText } from "@/components/common/rich-text/rich-text";
import { hostOf, SiteIcon } from "./website-step";
import { StepHeader } from "./step-header";

const ABOUT_MAX = 20_000;

const linkClass =
    "shrink-0 rounded-sm font-display text-help font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

/** Changed on the step that asks for it, or right here when it was found on the website. */
export type Fact = { name: string; value: string } & (
    { onChange: () => void } | { onEdit: (value: string) => void; max: number }
);

/** The last step: everything known of the company, from its website and from the answers, to correct before it is kept. */
export function ReviewStep({
    titleId,
    facts,
    about,
    onAboutChange,
    reading,
    onStopWaiting,
}: {
    titleId: string;
    facts: Fact[];
    about: string;
    onAboutChange: (about: string) => void;
    /** Set while the website is still being read. */
    reading: { website: string; site: SiteCard | undefined; pages: string[] } | null;
    onStopWaiting: () => void;
}) {
    const { t } = useTranslation();
    const aboutId = useId();
    return (
        <>
            <StepHeader
                id={titleId}
                icon="office"
                title={t("onboarding.review.title")}
                lede={t("onboarding.review.lede")}
            />
            <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[4fr_5fr]">
                <div data-enter className="flex min-w-0 flex-col gap-2">
                    <span className="font-display text-label font-semibold text-ink">
                        {t("onboarding.review.facts")}
                    </span>
                    <dl className="relative -me-3 flex max-h-80 flex-col gap-3 overflow-y-auto py-1 pe-3 short:max-h-67 max-lg:max-h-none">
                        {facts.map((fact) => (
                            <FactRow key={fact.name} fact={fact} />
                        ))}
                    </dl>
                </div>
                <div data-enter className="flex min-w-0 flex-col gap-2">
                    <span id={aboutId} className="font-display text-label font-semibold text-ink">
                        {t("onboarding.review.about")}
                    </span>
                    {reading ? (
                        <Reading {...reading} onStopWaiting={onStopWaiting} />
                    ) : (
                        <RichText
                            labelledBy={aboutId}
                            value={about}
                            onValueChange={onAboutChange}
                            placeholder={t("onboarding.review.aboutPlaceholder")}
                            maxLength={ABOUT_MAX}
                            tags={false}
                            className="h-80 short:h-67"
                        />
                    )}
                </div>
            </div>
        </>
    );
}

function FactRow({ fact }: { fact: Fact }) {
    const { t } = useTranslation();
    const { name, value } = fact;
    /** What is being typed over a value found on the website. */
    const [draft, setDraft] = useState<string | null>(null);
    const keep = () => {
        if (draft !== null && "onEdit" in fact && draft.trim() !== value) fact.onEdit(draft.trim());
        setDraft(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        // Enter would create the workspace.
        event.preventDefault();
        if (event.key === "Enter") keep();
        else setDraft(null);
    };
    return (
        <div className="flex items-baseline gap-3">
            <dt className="w-26 shrink-0 font-display text-help font-medium text-muted">{name}</dt>
            <dd className="min-w-0 flex-1 text-[15px] leading-5.5 font-medium text-ink">
                {draft !== null && "max" in fact ? (
                    <Input
                        autoFocus
                        aria-label={name}
                        maxLength={fact.max}
                        value={draft}
                        onValueChange={setDraft}
                        onBlur={keep}
                        onKeyDown={onKeyDown}
                        className="h-9 px-2.5 text-[15px] tracking-normal"
                    />
                ) : (
                    value || <MusingMark className="my-1.5" />
                )}
            </dd>
            {value && draft === null && (
                <BaseButton
                    aria-label={t("onboarding.review.changeOne", { name })}
                    onClick={"onChange" in fact ? fact.onChange : () => setDraft(value)}
                    className={linkClass}
                >
                    {t("onboarding.review.change")}
                </BaseButton>
            )}
        </div>
    );
}

/** The pages the agent has opened, as it opens them. */
function Reading({
    website,
    site,
    pages,
    onStopWaiting,
}: {
    website: string;
    site: SiteCard | undefined;
    pages: string[];
    onStopWaiting: () => void;
}) {
    const { t } = useTranslation();
    return (
        <div
            aria-busy="true"
            className="flex h-80 flex-col gap-5 overflow-hidden rounded-control border border-edge bg-surface p-5 short:h-67 short:gap-4"
        >
            <div className="flex items-center gap-3.5">
                <SiteIcon icon={site?.icon} />
                <p role="status" className="min-w-0 truncate text-body font-medium text-ink">
                    {t("onboarding.review.reading", { site: hostOf(website) })}
                </p>
            </div>
            <ul className="relative flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
                {pages.map((page, index) => (
                    <li key={index} className="flex items-center gap-2.5 text-help font-medium text-ink-soft">
                        <Icon name="check" className="shrink-0 text-positive" />
                        <span className="truncate">{page}</span>
                    </li>
                ))}
                <li>
                    <Musing about="look" />
                </li>
            </ul>
            <BaseButton onClick={onStopWaiting} className={`${linkClass} self-start`}>
                {t("onboarding.review.byHand")}
            </BaseButton>
        </div>
    );
}
