import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@ouvrage/ui/checkbox";
import { cn } from "@ouvrage/ui/cn";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";

/** The law as the Journal officiel published it. */
const OFFICIAL_TEXT = "https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf";

const linkClass =
    "rounded-sm font-semibold whitespace-nowrap text-ink-soft underline underline-offset-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring";

/** Leads to Ouvrage's entry on law 18-07, or to the official text where nobody is signed in (`official`). */
function LawLink({ official, children }: { official: boolean; children: ReactNode }) {
    return official ? (
        <a href={OFFICIAL_TEXT} target="_blank" rel="noreferrer" className={linkClass}>
            {children}
        </a>
    ) : (
        <Link
            to="/knowledge/ouvrage/$area/$slug"
            params={{ area: "digital", slug: "personal-data-law" }}
            className={linkClass}
        >
            {children}
        </Link>
    );
}

/** What law 18-07 has to do with the page. */
export function LawNote({
    about,
    official = false,
    className,
}: {
    about: "overview" | "account";
    official?: boolean;
    className?: string;
}) {
    const { t } = useTranslation();
    return (
        <p
            className={cn(
                "-mt-1.5 -mb-4 shrink-0 font-display text-[13px] leading-4.5 font-medium text-pretty text-muted",
                className,
            )}
        >
            {t(`law.notes.${about}`)} <LawLink official={official}>{t("law.read")}</LawLink>
        </p>
    );
}

/** The box that has to be ticked to make an account. It only blocks the form: nothing records it. */
export function LawCheck() {
    const { t } = useTranslation();
    return (
        <Field data-enter name="law" className="gap-1.5">
            <div className="flex items-start gap-3">
                <Checkbox required className="mt-px" />
                <div className="font-display text-sm leading-5.5 font-medium text-pretty text-ink-soft">
                    <FieldLabel className="cursor-pointer text-sm leading-5.5 font-medium tracking-normal text-ink-soft">
                        {t("law.check")}
                    </FieldLabel>{" "}
                    <LawLink official>{t("law.name")}</LawLink>
                </div>
            </div>
            <FieldError>{t("law.required")}</FieldError>
        </Field>
    );
}
