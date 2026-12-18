import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { WEBSITE_MAX, websiteOf } from "@ouvrage/shared";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { useSettled } from "@/libs/use-settled";
import { useTRPC } from "@/trpc";
import { StepHeader } from "./step-header";

/** Asks for the company's website and shows whose it is as soon as the address is typed. */
export function WebsiteStep({
    titleId,
    value,
    onValueChange,
}: {
    titleId: string;
    value: string;
    onValueChange: (value: string) => void;
}) {
    const { t } = useTranslation();
    return (
        <>
            <StepHeader
                id={titleId}
                icon="globe"
                title={t("onboarding.website.title")}
                lede={t("onboarding.website.lede")}
            />
            <Field
                data-enter
                name="website"
                check={(typed) =>
                    typed.trim() && !websiteOf(typed) ? t("onboarding.website.invalid") : undefined
                }
            >
                <FieldLabel>{t("onboarding.website.label")}</FieldLabel>
                <Input
                    inputMode="url"
                    autoComplete="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={WEBSITE_MAX}
                    placeholder={t("onboarding.website.placeholder")}
                    value={value}
                    onValueChange={onValueChange}
                />
                <FieldError />
            </Field>
            <Site address={websiteOf(value)} />
        </>
    );
}

/** As tall whatever it shows, so that the buttons under it stay where they are. */
function Site({ address }: { address: string | null }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const settled = useSettled(address, 500);
    const { data, isError } = useQuery(
        trpc.research.look.queryOptions(
            { website: settled! },
            { enabled: settled !== null, staleTime: Infinity, retry: false },
        ),
    );
    const typing = address !== settled;
    return (
        <div data-enter aria-live="polite" className="flex h-17 items-center">
            {!address ? null : isError && !typing ? (
                <p className="text-body font-medium text-muted">{t("onboarding.website.unreachable")}</p>
            ) : (
                <div className="flex w-full items-center gap-3.5 rounded-control bg-raised px-4 py-3">
                    {data && !typing ? (
                        <>
                            <SiteIcon icon={data.icon} />
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="truncate font-display text-label font-semibold text-ink">
                                    {data.title}
                                </span>
                                <span className="truncate text-help font-medium text-muted">
                                    {hostOf(data.url)}
                                </span>
                            </div>
                        </>
                    ) : (
                        <>
                            <Skeleton className="size-8 rounded-control" />
                            <div className="flex flex-col gap-2">
                                <Skeleton className="w-56" />
                                <Skeleton className="h-3 w-32" />
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export const SiteIcon = ({ icon }: { icon: string | null | undefined }) =>
    icon ? (
        <img src={icon} alt="" className="size-8 shrink-0 object-contain" />
    ) : (
        <span className="flex size-8 shrink-0 items-center justify-center text-muted">
            <Icon name="globe" />
        </span>
    );
