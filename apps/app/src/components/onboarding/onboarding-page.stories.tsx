import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { COMPANY, SITE } from "@/test/research";
import { withApp } from "@/test/stories";
import { InviteStep } from "./invite-step";
import { OnboardingFlow, type Step } from "./onboarding-flow";
import { OnboardingShell } from "./onboarding-shell";
import { ReviewStep } from "./review-step";

const meta: Meta = {
    title: "Pages/Onboarding",
    parameters: { bare: true },
    decorators: [withApp()],
};
export default meta;

const invite = <InviteStep workspace="Atlas Énergie" onDone={() => {}} />;

function Flow() {
    const [step, setStep] = useState<Step>("website");
    const [created, setCreated] = useState(false);
    return (
        <OnboardingShell>
            {created ? (
                invite
            ) : (
                <OnboardingFlow step={step} onStep={setStep} onCreated={() => setCreated(true)} />
            )}
        </OnboardingShell>
    );
}

/** Answer each step to reach the next, through to the invitations. Nothing is saved. */
export const Questions: StoryObj = { render: () => <Flow /> };

const FACTS = [
    ["Company name", COMPANY.name],
    ["Industries", "Energy & hydrocarbons, Construction & public works"],
    ["Offers", COMPANY.facts.offers],
    ["Works for", COMPANY.facts.customers],
    ["Based in", COMPANY.facts.based],
    ["Founded", COMPANY.facts.founded],
    ["Certified", COMPANY.facts.certifications],
    ["Website", "atlas-energie.example"],
    ["Main goal", "Prepare tenders and calls for bids"],
    ["Preset", "Public procurement"],
].map(([name, value]) => ({ name: name!, value: value!, onEdit: () => {}, max: 160 }));
/** Before the website is read. */
const ANSWERED = ["Website", "Main goal", "Preset"];

function Review({ reading = false }: { reading?: boolean }) {
    const [about, setAbout] = useState(COMPANY.markdown);
    const pages = ["Atlas Énergie - Home", "Our services", "Quality and safety"];
    return (
        <OnboardingShell>
            <div className="flex w-full max-w-240 flex-col gap-8 short:gap-6">
                <ReviewStep
                    titleId="review"
                    facts={
                        reading
                            ? [
                                  ...FACTS.slice(0, 2).map((fact) => ({ ...fact, value: "" })),
                                  ...FACTS.filter(({ name }) => ANSWERED.includes(name)),
                              ]
                            : FACTS
                    }
                    about={about}
                    onAboutChange={setAbout}
                    reading={reading ? { website: SITE.url, site: SITE, pages } : null}
                    onStopWaiting={() => {}}
                />
            </div>
        </OnboardingShell>
    );
}

/** The last step while the website is still being read. */
export const ReviewReading: StoryObj = {
    name: "Review, still reading",
    render: () => <Review reading />,
};

export const InviteTeammates: StoryObj = {
    render: () => <OnboardingShell>{invite}</OnboardingShell>,
};
