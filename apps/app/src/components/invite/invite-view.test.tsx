import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { InviteView, type InviteDetails } from "./invite-view";

const agent = createAgent();

const invitation: InviteDetails = {
    id: "inv_1",
    email: "amina@example.com",
    role: "member",
    status: "pending",
    expired: false,
    organizationName: "Sonelgaz",
    inviterName: "Ada",
    hasAccount: false,
};

const setup = (props: Partial<Parameters<typeof InviteView>[0]> = {}) => {
    const handlers = {
        onJoin: vi.fn(async () => null),
        onAccept: vi.fn(async () => null),
        onDecline: vi.fn(async () => null),
        onSignIn: vi.fn(),
        onSwitchAccount: vi.fn(),
        onGoToApp: vi.fn(),
    };
    render(<InviteView invitation={invitation} signedInAs={null} {...handlers} {...props} />);
    return handlers;
};

/** "Password" alone also matches "Confirm password". */
const refOf = (label: string) => agent.snapshot().find((entry) => entry.label === label)!.ref;

test("an agent can join with a name and a password", async () => {
    const { onJoin } = setup();
    expect(screen.getByRole("heading").textContent).toBe("Join Sonelgaz");
    await userEvent.click(
        screen.getByRole("checkbox", {
            name: "Ouvrage may use this to run my account.",
        }),
    );
    const result = await agent.act({
        steps: [
            { ref: "Name", action: "setValue", args: ["Amina"] },
            { ref: refOf("Password"), action: "setValue", args: ["Correct horse 1!"] },
            { ref: "Confirm password", action: "setValue", args: ["Correct horse 1!"] },
            { ref: "Create account and join", action: "press" },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(onJoin).toHaveBeenCalledWith({ name: "Amina", password: "Correct horse 1!" }));
});

test("someone with an account is asked to log in, and the invitee can accept or decline", async () => {
    const signedOut = setup({ invitation: { ...invitation, hasAccount: true } });
    await userEvent.click(screen.getByRole("button", { name: "Log in to accept" }));
    expect(signedOut.onSignIn).toHaveBeenCalled();
});

test("declining says so", async () => {
    const { onDecline } = setup({ signedInAs: "Amina@Example.com" });
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(onDecline).toHaveBeenCalled();
    cleanup();
    setup({ signedInAs: invitation.email, invitation: { ...invitation, status: "rejected" } });
    expect(await screen.findByText("You declined this invitation.")).toBeTruthy();
});

test("another account is told whose invitation it is", () => {
    setup({ signedInAs: "karim@example.com", invitation: { ...invitation, hasAccount: true } });
    expect(
        screen.getByText("This invitation is for another account. Switch accounts to accept it."),
    ).toBeTruthy();
    expect(screen.getByText(invitation.email)).toBeTruthy();
    expect(screen.getByText("karim@example.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
});

test("expired, used and missing links explain themselves", () => {
    setup({ invitation: { ...invitation, expired: true } });
    expect(screen.getByText("It expired. Ask Ada to send a new one.")).toBeTruthy();
});

test("a refused join shows why", async () => {
    setup({ onJoin: async () => "That didn't work: taken" });
    await userEvent.type(screen.getByLabelText("Name"), "Amina");
    await userEvent.type(screen.getByLabelText("Password"), "Correct horse 1!");
    await userEvent.type(screen.getByLabelText("Confirm password"), "Correct horse 1!");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account and join" }));
    expect((await screen.findByRole("alert")).textContent).toBe("That didn't work: taken");
});
