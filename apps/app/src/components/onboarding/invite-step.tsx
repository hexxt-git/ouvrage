import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { InviteForm } from "@/components/team/invite-form";
import { leavePage, StaggeredPage } from "@/components/common/page-motion";
import { StepHeader } from "./step-header";

/** After the workspace exists: invite teammates, or go straight in. */
export function InviteStep({ workspace, onDone }: { workspace: string; onDone: () => void }) {
    const { t } = useTranslation();
    const page = useRef<HTMLDivElement>(null);

    async function leave() {
        await leavePage(page.current!).finished;
        onDone();
    }

    return (
        <StaggeredPage ref={page}>
            <div className="flex w-full max-w-150 flex-col gap-8 short:gap-6">
                <StepHeader
                    icon="person-add"
                    title={t("onboarding.invite.title")}
                    lede={t("onboarding.invite.lede", { name: workspace })}
                />
                <InviteForm
                    actions={() => (
                        <Button variant="outline" size="lg" onClick={() => void leave()}>
                            {t("onboarding.invite.done")}
                        </Button>
                    )}
                />
            </div>
        </StaggeredPage>
    );
}
