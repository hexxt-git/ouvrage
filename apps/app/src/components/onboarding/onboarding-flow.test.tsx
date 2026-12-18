import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { AppToaster } from "@/components/shell/app-toaster";
import { InviteDialog } from "@/components/team/invite-dialog";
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

test("an agent can onboard a company from start to a created workspace", async () => {
    const { calls, wrapper } = testTrpc({ "organizations.create": () => ({ id: "org_1" }) });
    const onCreated = vi.fn();
    render(<Flow onCreated={onCreated} />, { wrapper });

    await act([
        { ref: "Company name", action: "setValue", args: ["Sonelgaz"] },
        { ref: "Team size", action: "setValue", args: ["51-200"] },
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
        { ref: "Submit", action: "press" },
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
                    teamSize: "51-200",
                    goal: "tenders",
                    source: null,
                    standards: "builtin",
                    preset: "procurement",
                },
            },
        },
    ]);
    expect(auth.setActive).toHaveBeenCalledWith({ organizationId: "org_1" });
});

test("a step cannot be passed without an answer", async () => {
    const { wrapper } = testTrpc({});
    render(<Flow />, { wrapper });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading").textContent).toBe("Set up your workspace");
});

test("a choice's error clears as soon as something is chosen", async () => {
    const { wrapper } = testTrpc({});
    render(<Flow />, { wrapper });
    await userEvent.type(screen.getByLabelText("Company name"), "Sonelgaz");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    const group = screen.getByRole("radiogroup", { name: "Team size" });
    await waitFor(() => expect(group.getAttribute("aria-invalid")).toBe("true"));

    await userEvent.click(screen.getByText("11–50"));
    await waitFor(() => expect(group.getAttribute("aria-invalid")).not.toBe("true"));
});

test("each person is invited with their own role, and the list says how each went", async () => {
    const { wrapper } = testTrpc({});
    render(
        <>
            <InviteStep workspace="Sonelgaz" onDone={() => {}} />
            <AppToaster />
        </>,
        { wrapper },
    );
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

test("the dialog's Cancel turns into Close while everyone listed has been invited", async () => {
    const { wrapper } = testTrpc({});
    render(<InviteDialog />, { wrapper });
    await userEvent.click(screen.getByRole("button", { name: "Invite members" }));
    const field = await screen.findByLabelText("Email addresses");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();

    await userEvent.type(field, "amina@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send invitations" }));
    expect(await screen.findByRole("button", { name: "Close" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

    await userEvent.type(field, "karim@example.com");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
});

test("a pasted list becomes one row per address, names and repeats dropped", async () => {
    const { wrapper } = testTrpc({});
    render(<InviteStep workspace="Sonelgaz" onDone={() => {}} />, { wrapper });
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
    render(<InviteStep workspace="Sonelgaz" onDone={() => {}} />, { wrapper });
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
    await userEvent.click(screen.getByText("11–50"));
    await userEvent.type(screen.getByLabelText("Company name"), "Son");
    expect(screen.getByRole("heading").textContent).toBe("Set up your workspace");
    expect(screen.getByLabelText<HTMLInputElement>("Company name").value).toBe("Son");
});
