import type { ReactNode } from "react";
import { GridPattern } from "@/components/brand/grid-pattern";
import { PreferencesBar } from "@/components/preferences/preferences-bar";
import { Frame } from "@/components/shell/frame";

export function OnboardingShell({ action, children }: { action?: ReactNode; children: ReactNode }) {
    return (
        <Frame>
            <GridPattern variant="onboarding" />
            <div className="absolute end-4 top-4 z-10 flex items-center gap-2">
                {action}
                <PreferencesBar />
            </div>
            <main className="relative flex flex-1 items-center px-6 pt-20 pb-10 sm:px-12 lg:px-[10.5%] lg:py-14 lg:short:py-7">
                {children}
            </main>
        </Frame>
    );
}
