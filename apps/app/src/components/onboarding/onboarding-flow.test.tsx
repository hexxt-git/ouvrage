import type { ReactNode } from "react";
import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { AppToaster } from "@/components/shell/app-toaster";
import { InviteDialog } from "@/components/team/invite-dialog";
import { COMPANY, researchHandlers } from "@/test/research";
import { testTrpc } from "@/test/trpc";
import { InviteStep } from "./invite-step";
import { OnboardingFlow, type Step } from "./onboarding-flow";

const auth = vi.hoisted(() => ({
    setActive: vi.fn(async (_input: unknown) => ({ data: {}, error: null })),
    invite: vi.fn(async (input: { email: string }) =>
        input.email.startsWith("bad")
            ? { data: null, error: { code: "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION" } }
            : { data: {}, error: null },
    ),
}));

vi.mock("@/libs/auth-client", () => ({
    authClient: { organization: { setActive: auth.setActive, inviteMember: auth.invite } },
    unwrap: async (promise: Promise<{ data: unknown }>) => (await promise).data,
}));

const agent = createAgent();

beforeEach(() => {
    auth.setActive.mockClear();
    auth.invite.mockClear();
});

/** The route's part: the step is held outside the flow. */
function Flow({ onCreated = () => {}, initial }: { onCreated?: () => void; initial?: Step }) {
    const [step, setStep] = useState(initial);
    return <OnboardingFlow step={step} onStep={setStep} onCreated={onCreated} />;
}

async function act(steps: Parameters<typeof agent.act>[0]["steps"]) {
    const result = await agent.act({ steps });
    expect(result.ok, result.error?.message).toBe(true);
}

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

/** What no website says, up to the review. */
async function answerTheRest() {
    await act([
        { ref: "Main goal", action: "setValue", args: ["tenders"] },
        { ref: "Continue", action: "press" },
    ]);
    await act([{ ref: "Public procurement", action: "press" }]);
    await act([{ ref: "Skip for now", action: "press" }]);
    await act([
        { ref: "Role", action: "setValue", args: ["Head of procurement"] },
        { ref: "Continue", action: "press" },
    ]);
}

async function giveWebsite() {
    await act([
        { ref: "Website", action: "setValue", args: ["atlas-energie.example"] },
        { ref: "Continue", action: "press" },
    ]);
}

const withToasts = (page: ReactNode) => (
    <>
        {page}
        <AppToaster />
    </>
);

test("with a website, the name and industries aren't asked, and what it says is kept", async () => {
    const { calls, wrapper } = testTrpc({
        ...researchHandlers(),
        "organizations.create": () => ({ id: "org_1" }),
    });
    const onCreated = vi.fn();
    render(<Flow onCreated={onCreated} />, { wrapper });
    await giveWebsite();
    await answerTheRest();

    await waitFor(() => expect(heading()).toBe("Check what we know about your company"));
    expect(screen.getByText("Atlas Énergie")).toBeTruthy();
    expect(screen.getByText("Oran; all of Algeria")).toBeTruthy();
    expect(screen.getByText("Energy & hydrocarbons, Construction & public works")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "About the company" }).textContent).toContain(
        "medium-voltage",
    );

    // One answer is changed, and the way on leads back here.
    await userEvent.click(screen.getByRole("button", { name: "Change Main goal" }));
    await waitFor(() => expect(heading()).toBe("What should Ouvrage help with most?"));
    await act([
        { ref: "Main goal", action: "setValue", args: ["quality"] },
        { ref: "Continue", action: "press" },
    ]);
    await waitFor(() => expect(heading()).toBe("Check what we know about your company"));
    // What the website says is corrected on the spot; Enter keeps it without creating anything.
    await userEvent.click(screen.getByRole("button", { name: "Change Founded" }));
    const founded = screen.getByLabelText("Founded");
    await userEvent.clear(founded);
    await userEvent.type(founded, "2011{Enter}");
    expect(screen.getByText("2011")).toBeTruthy();
    expect(calls.some(({ path }) => path === "organizations.create")).toBe(false);
    await act([{ ref: "Create the workspace", action: "press" }]);
    await waitFor(() => expect(onCreated).toHaveBeenCalled());

    expect(calls.find(({ path }) => path === "research.start")!.input).toEqual({
        website: "https://atlas-energie.example/",
        locale: "en",
    });
    const input = calls.find(({ path }) => path === "organizations.create")!.input as {
        name: string;
        profile: object;
        about: { title: string; markdown: string };
    };
    expect(input.name).toBe("Atlas Énergie");
    expect(input.profile).toMatchObject({ industries: COMPANY.industries, goal: "quality" });
    expect(input.about.title).toBe("About Atlas Énergie");
    expect(input.about.markdown).toContain("- **Founded**: 2011");
    expect(input.about.markdown).toContain("- **Certified**: ISO 9001, ISO 45001");
    expect(input.about.markdown).toContain(COMPANY.markdown);
    expect(input.about.markdown).not.toContain("Head of procurement");
});

test("the review waits for the website, and one can go on without it", async () => {
    const { wrapper } = testTrpc({
        ...researchHandlers({ status: "reading", pages: ["Home"], company: null }),
    });
    render(<Flow />, { wrapper });
    await giveWebsite();
    await answerTheRest();
    expect(await screen.findByText("Reading atlas-energie.example…")).toBeTruthy();
    expect(screen.getByText("Home")).toBeTruthy();
    const create = screen.getByRole<HTMLButtonElement>("button", { name: "Create the workspace" });
    expect(create.disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Fill it in myself" }));
    await waitFor(() => expect(heading()).toBe("Pick your industries"));
});

test("a website that can't be read leaves its questions to be answered", async () => {
    const { wrapper } = testTrpc({
        ...researchHandlers({ status: "failed", pages: [], company: null }),
        "research.look": () => {
            throw new Error("down");
        },
    });
    render(<Flow />, { wrapper });
    await userEvent.type(screen.getByLabelText("Website"), "not a site");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter an address such as company.com.")).toBeTruthy();
    await userEvent.clear(screen.getByLabelText("Website"));
    await userEvent.type(screen.getByLabelText("Website"), "gone.example");
    expect(await screen.findByText(/We couldn't open this site/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(heading()).toBe("What should Ouvrage help with most?"));
    await answerTheRest();
    expect(await screen.findByText("We couldn't find your company's name on its website.")).toBeTruthy();
    await act([
        { ref: "Company name", action: "setValue", args: ["Atlas"] },
        { ref: "Continue", action: "press" },
    ]);
    expect(await screen.findByText("We couldn't find this on your website.")).toBeTruthy();
    await act([
        { ref: "Energy & hydrocarbons", action: "setChecked", args: [true] },
        { ref: "Continue", action: "press" },
    ]);
    await waitFor(() => expect(heading()).toBe("Check what we know about your company"));
    expect(screen.getByText("Atlas")).toBeTruthy();
});

test("an agent can onboard a company without a website, from start to a created workspace", async () => {
    const { calls, wrapper } = testTrpc({ "organizations.create": () => ({ id: "org_1" }) });
    const onCreated = vi.fn();
    render(<Flow onCreated={onCreated} />, { wrapper });

    await act([{ ref: "Skip for now", action: "press" }]);
    await act([
        { ref: "Company name", action: "setValue", args: ["Sonelgaz"] },
        { ref: "Continue", action: "press" },
    ]);
    await act([
        { ref: "Energy & hydrocarbons", action: "setChecked", args: [true] },
        { ref: "Public administration", action: "setChecked", args: [true] },
        { ref: "Continue", action: "press" },
    ]);
    await act([
        { ref: "Main goal", action: "setValue", args: ["tenders"] },
        { ref: "Continue", action: "press" },
    ]);
    await act([{ ref: "Public procurement", action: "press" }]);
    await act([{ ref: "Skip for now", action: "press" }]);
    await act([
        { ref: "Role", action: "setValue", args: ["Head of procurement"] },
        { ref: "Continue", action: "press" },
    ]);
    await act([
        { ref: "About the company", action: "setValue", args: ["Electricity and gas."] },
        { ref: "Create the workspace", action: "press" },
    ]);

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(calls.filter((call) => call.path === "organizations.create")).toEqual([
        {
            path: "organizations.create",
            input: {
                name: "Sonelgaz",
                jobTitle: "Head of procurement",
                profile: {
                    industries: ["public", "energy"],
                    goal: "tenders",
                    source: null,
                    standards: "builtin",
                    preset: "procurement",
                },
                about: { title: "About Sonelgaz", markdown: expect.stringMatching(/Electricity and gas\.$/) },
            },
        },
    ]);
    expect(auth.setActive).toHaveBeenCalledWith({ organizationId: "org_1" });
});

test("a step cannot be passed without an answer", async () => {
    const { wrapper } = testTrpc({});
    render(<Flow initial="workspace" />, { wrapper });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading").textContent).toBe("Set up your workspace");
});

test("a choice's error clears as soon as something is chosen", async () => {
    const { wrapper } = testTrpc({});
    render(<Flow initial="workspace" />, { wrapper });
    await userEvent.type(screen.getByLabelText("Company name"), "Sonelgaz");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText("Pick your industries");
    await userEvent.click(screen.getByText("Telecoms"));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText("What should Ouvrage help with most?");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    const group = screen.getByRole("radiogroup", { name: "Main goal" });
    await waitFor(() => expect(group.getAttribute("aria-invalid")).toBe("true"));

    await userEvent.click(within(group).getAllByRole("radio")[0]!);
    await waitFor(() => expect(group.getAttribute("aria-invalid")).not.toBe("true"));
});

test("each person is invited with their own role, and the list says how each went", async () => {
    const { wrapper } = testTrpc({});
    render(withToasts(<InviteStep workspace="Sonelgaz" onDone={() => {}} />), { wrapper });
    await act([
        { ref: "Email addresses", action: "setValue", args: ["amina@example.com, bad@example.com"] },
        { ref: "Add", action: "press" },
    ]);
    await userEvent.click(
        within(screen.getAllByRole("radiogroup", { name: "Role of amina@example.com" })[0]!).getByRole(
            "radio",
            {
                name: "Admin",
            },
        ),
    );
    await act([{ ref: "Send invitations", action: "press" }]);
    await waitFor(() => expect(auth.invite).toHaveBeenCalledTimes(2));
    expect(auth.invite).toHaveBeenCalledWith({ email: "amina@example.com", role: "admin" });
    expect(auth.invite).toHaveBeenCalledWith({ email: "bad@example.com", role: "member" });
    const region = await screen.findByRole("region", { name: "Notifications" });
    expect(within(region).getByText("Sent 1 of 2 invitations")).toBeTruthy();
    expect(screen.getByText("bad@example.com is already invited.")).toBeTruthy();
    const sentRow = screen.getByText("amina@example.com").closest("tr")!;
    expect(within(sentRow).getAllByText("Sent").length).toBeGreaterThan(0);
    expect(within(sentRow).queryByRole("radiogroup")).toBeNull();

    await act([{ ref: "Send invitations", action: "press" }]);
    await waitFor(() => expect(auth.invite).toHaveBeenCalledTimes(3));
    expect(auth.invite).toHaveBeenLastCalledWith({ email: "bad@example.com", role: "member" });
});

test("the dialog closes once everyone is invited, and stays while someone couldn't be", async () => {
    const { wrapper } = testTrpc({});
    render(withToasts(<InviteDialog />), { wrapper });
    const open = () => userEvent.click(screen.getByRole("button", { name: "Invite members" }));
    await open();
    await userEvent.type(await screen.findByLabelText("Email addresses"), "bad@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send invitations" }));
    expect(await screen.findByText("bad@example.com is already invited.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Remove bad@example.com" }));
    await userEvent.type(screen.getByLabelText("Email addresses"), "amina@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send invitations" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await open();
    await screen.findByRole("dialog");
    expect(screen.queryByText("amina@example.com")).toBeNull();
});

test("a pasted list becomes one row per address, names and repeats dropped", async () => {
    const { wrapper } = testTrpc({});
    render(withToasts(<InviteStep workspace="Sonelgaz" onDone={() => {}} />), { wrapper });
    const field = await screen.findByLabelText<HTMLInputElement>("Email addresses");
    await userEvent.click(field);
    await userEvent.paste("Amina Haddad <Amina@example.com>, karim@example.com\namina@example.com; lina@");
    expect(screen.getByText("amina@example.com")).toBeTruthy();
    expect(screen.getByText("karim@example.com")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(2);
    expect(field.value).toBe("lina@");
});

test("a wrong address stays in the field, is named, and blocks the sending", async () => {
    const { wrapper } = testTrpc({});
    render(withToasts(<InviteStep workspace="Sonelgaz" onDone={() => {}} />), { wrapper });
    const field = await screen.findByLabelText("Email addresses");
    await userEvent.type(field, "karim@{Enter}");
    expect(await screen.findByText("Check these addresses: karim@")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Send invitations" }));
    expect(auth.invite).not.toHaveBeenCalled();
    await userEvent.type(field, "example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send invitations" }));
    await waitFor(() =>
        expect(auth.invite).toHaveBeenCalledWith({ email: "karim@example.com", role: "member" }),
    );
});

test("a link to a later step starts at the first unanswered one", () => {
    const { wrapper } = testTrpc({});
    render(<Flow initial="role" />, { wrapper });
    expect(screen.getByRole("heading").textContent).toBe("Set up your workspace");
});

test("typing the last missing answer of a fallback step doesn't submit it", async () => {
    const { wrapper } = testTrpc({});
    render(<Flow initial="role" />, { wrapper });
    await userEvent.type(screen.getByLabelText("Company name"), "Son");
    expect(screen.getByRole("heading").textContent).toBe("Set up your workspace");
    expect(screen.getByLabelText<HTMLInputElement>("Company name").value).toBe("Son");
});
