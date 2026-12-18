import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Person } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Avatar } from "@ouvrage/ui/table";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";

/** The project as a page that fills in while it is being set up. Paper stays white in dark mode. */
export function ProjectPreview({
    name,
    client,
    brief,
    people,
}: {
    name: string;
    client: string;
    brief: string;
    people: Person[];
}) {
    const { t } = useTranslation();
    return (
        <div
            aria-hidden="true"
            className="relative hidden min-w-0 flex-1 justify-center overflow-hidden rounded-br-panel bg-brand px-10 pt-14 lg:flex"
        >
            <span className="absolute top-[18%] left-0 h-[22%] w-[26%] bg-graphite/7" />
            <span className="absolute top-0 left-[26%] h-[18%] w-[34%] bg-graphite/7" />
            <span className="absolute right-0 bottom-[12%] h-[24%] w-[22%] bg-graphite/7" />
            <div className="relative flex w-full max-w-130">
                <span className="absolute inset-x-0 top-0 -bottom-10 origin-bottom rotate-3 rounded-lg border border-black/8 bg-[#eef1f3]" />
                <div className="relative flex flex-1 flex-col gap-8 overflow-hidden rounded-t-lg bg-white px-11 pt-12 font-display text-[#3c3c43]">
                    <div className="flex flex-col gap-2">
                        <span className="line-clamp-3 text-[30px] leading-9 font-bold tracking-[-0.02em] wrap-anywhere text-[#111315]">
                            {name || <Bar className="my-2 h-6 w-3/5" />}
                        </span>
                        <span className="truncate text-sm font-medium">
                            {client || <Bar className="w-1/4" />}
                        </span>
                    </div>
                    <Section title={t("projects.background")}>
                        {brief ? (
                            <div className="paper max-h-33 overflow-hidden text-sm leading-5.5">
                                <RichTextView markdown={brief} links={false} />
                            </div>
                        ) : (
                            <>
                                <Bar />
                                <Bar className="w-11/12" />
                                <Bar className="w-2/3" />
                            </>
                        )}
                    </Section>
                    <Section title={t("projects.steps.team")}>
                        {people.map(({ name, email }) => (
                            <span key={email} className="flex min-w-0 items-center gap-3">
                                <Avatar name={name} email={email} className="size-9 text-[11px]" />
                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate text-[15px] leading-5 font-semibold text-[#111315]">
                                        {name}
                                    </span>
                                    <span className="truncate text-[13px] leading-4.5 font-normal text-[#72707a]">
                                        {email}
                                    </span>
                                </span>
                            </span>
                        ))}
                    </Section>
                </div>
            </div>
        </div>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <span className="flex shrink-0 flex-col gap-2.5">
            <span className="text-xs font-bold tracking-wide text-[#72707a] uppercase">{title}</span>
            {children}
        </span>
    );
}

/** Stands for text not written yet. */
const Bar = ({ className }: { className?: string }) => (
    <span className={cn("my-1 block h-2.5 rounded-xs bg-[#e8ebee]", className)} />
);
