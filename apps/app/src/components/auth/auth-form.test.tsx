import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { testTrpc } from "@/test/trpc";
import { ResetPasswordForm } from "./reset-password-form";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";

const auth = vi.hoisted(() => ({
    signIn: vi.fn(async (_input: unknown) => ({ error: null })),
    signUp: vi.fn(async (_input: unknown) => ({ error: null })),
    sendOtp: vi.fn(async (_input: unknown) => ({ error: null })),
    resetPassword: vi.fn(async (_input: unknown) => ({ error: null })),
}));

vi.mock("@/libs/auth-client", () => ({
    authClient: {
        signIn: { email: auth.signIn },
        signUp: { email: auth.signUp },
        emailOtp: { sendVerificationOtp: auth.sendOtp, resetPassword: auth.resetPassword },
    },
    unwrap: async (promise: Promise<{ data: unknown; error: object | null }>) => {
        const { data, error } = await promise;
        if (error) throw Object.assign(new Error(), error);
        return data;
    },
}));

const agent = createAgent();

const signInForm = (props: Partial<Parameters<typeof SignInForm>[0]> = {}) =>
    render(
        <SignInForm
            onSignedIn={() => {}}
            onVerify={() => {}}
            onForgotPassword={() => {}}
            onSignUp={() => {}}
            {...props}
        />,
        { wrapper: testTrpc({}).wrapper },
    );
const signUpForm = (props: Partial<Parameters<typeof SignUpForm>[0]> = {}) =>
    render(<SignUpForm onSignedUp={() => {}} onSignIn={() => {}} {...props} />, {
        wrapper: testTrpc({}).wrapper,
    });
const resetForm = () =>
    render(<ResetPasswordForm email="ada@example.com" onDone={() => {}} onBack={() => {}} />, {
        wrapper: testTrpc({}).wrapper,
    });

beforeEach(() => {
    auth.signIn.mockClear();
    auth.signUp.mockClear();
    auth.resetPassword.mockClear();
});

const named = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");

test("an agent can find, fill and submit the login form", async () => {
    const onSignedIn = vi.fn();
    signInForm({ onSignedIn });

    const components = named();
    for (const entry of components)
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    const labels = components.map((entry) => entry.label);
    for (const label of ["Email", "Password", "Login", "New here? Create an account"])
        expect(labels, `${label} is missing from the snapshot`).toContain(label);

    const result = await agent.act({
        steps: [
            { ref: "Email", action: "setValue", args: ["ada@example.com"] },
            { ref: "Password", action: "setValue", args: ["Correct horse 1!"] },
            { ref: "Login", action: "press" },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    expect(auth.signIn).toHaveBeenCalledWith({ email: "ada@example.com", password: "Correct horse 1!" });
    expect(auth.signUp).not.toHaveBeenCalled();
});

test("an agent can create an account", async () => {
    signUpForm();

    const result = await agent.act({
        steps: [
            { ref: "Name", action: "setValue", args: ["Ada"] },
            { ref: "Email", action: "setValue", args: ["ada@example.com"] },
            { ref: "Password", action: "setValue", args: ["Correct horse 1!"] },
            { ref: "Create account", action: "press" },
        ],
    });
    expect(await screen.findByText("Tick this box to continue.")).toBeTruthy();
    expect(auth.signUp).not.toHaveBeenCalled();
    await userEvent.click(
        screen.getByRole("checkbox", {
            name: "Ouvrage may use this to run my account.",
        }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(auth.signUp).toHaveBeenCalled());
    expect(auth.signUp).toHaveBeenCalledWith({
        email: "ada@example.com",
        password: "Correct horse 1!",
        name: "Ada",
    });
});

test("signing up leads to confirming the address", async () => {
    const onSignedUp = vi.fn();
    signUpForm({ onSignedUp });
    expect(screen.queryByLabelText("Confirm password")).toBeNull();
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Correct horse 1!");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(onSignedUp).toHaveBeenCalledWith("ada@example.com"));
});

test("an unconfirmed account gets a new code instead of an error", async () => {
    auth.signIn.mockResolvedValueOnce({ error: { code: "EMAIL_NOT_VERIFIED" } } as never);
    const onVerify = vi.fn();
    signInForm({ onVerify });
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Correct horse 1!");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => expect(onVerify).toHaveBeenCalledWith("ada@example.com"));
    expect(auth.sendOtp).toHaveBeenCalledWith({ email: "ada@example.com", type: "email-verification" });
    expect(screen.queryByRole("alert")).toBeNull();
});

test("a short password is refused before anything is sent", async () => {
    signInForm();
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));
    expect(auth.signIn).not.toHaveBeenCalled();
});

test("a field's error clears as soon as it is edited and returns on the next submit", async () => {
    signInForm();
    const email = screen.getByLabelText("Email");
    const login = screen.getByRole("button", { name: "Login" });

    await userEvent.click(login);
    await waitFor(() => expect(email.getAttribute("aria-invalid")).toBe("true"));

    await userEvent.type(email, "a");
    await waitFor(() => expect(email.getAttribute("aria-invalid")).not.toBe("true"));

    await userEvent.click(login);
    await waitFor(() => expect(email.getAttribute("aria-invalid")).toBe("true"));
});

test("a refused sign-in's message clears when a field is edited", async () => {
    auth.signIn.mockResolvedValueOnce({ error: { message: "Invalid email or password" } } as never);
    signInForm();
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Correct horse 1!");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));
    await screen.findByRole("alert");
    await userEvent.type(screen.getByLabelText("Password"), "!");
    expect(screen.queryByRole("alert")).toBeNull();
});

test("a refused sign-in shows why", async () => {
    auth.signIn.mockResolvedValueOnce({ error: { message: "Invalid email or password" } } as never);
    signInForm();
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Correct horse 1!");
    await userEvent.click(screen.getByRole("button", { name: "Login" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Invalid email or password");
});

test("resetting refuses two different passwords until they match", async () => {
    resetForm();
    await userEvent.type(screen.getByLabelText("Code"), "123456");
    await userEvent.type(screen.getByLabelText("New password"), "A.c(d)+é 9$");
    const confirm = screen.getByLabelText("Confirm password");
    await userEvent.type(confirm, "Abc(d)+é 9$");
    const save = screen.getByRole("button", { name: "Set new password" });

    await userEvent.click(save);
    expect(await screen.findByText("The two passwords don't match.")).toBeTruthy();
    expect(auth.resetPassword).not.toHaveBeenCalled();

    await userEvent.clear(confirm);
    await userEvent.type(confirm, "A.c(d)+é 9$");
    // The announcer keeps its last words for a while.
    const ignore = "[data-ui-sdk-announcer]";
    expect(screen.queryByText("The two passwords don't match.", { ignore })).toBeNull();
    await userEvent.click(save);
    await waitFor(() => expect(auth.resetPassword).toHaveBeenCalled());
});

test("the broken password rules show once focus leaves, three at most, and clear on input", async () => {
    signUpForm();
    const password = screen.getByLabelText("Password");
    const problems = () => screen.queryAllByRole("listitem").map((item) => item.textContent);
    await userEvent.type(password, "a");
    expect(problems()).toEqual([]);
    await userEvent.click(screen.getByLabelText("Name"));
    await waitFor(() =>
        expect(problems()).toEqual(["Use at least 8 characters.", "Add a capital letter.", "Add a digit."]),
    );
    await userEvent.type(password, "BCDEFG7");
    expect(problems()).toEqual([]);
    await userEvent.click(screen.getByLabelText("Name"));
    await waitFor(() => expect(problems()).toEqual(["Add a symbol."]));
});

const invalid = (label: string) => screen.getByLabelText(label).getAttribute("aria-invalid") === "true";
/** Long enough for a field's deferred check to have run. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

test("a field is checked when focus leaves it, not while typing", async () => {
    signInForm();
    await userEvent.type(screen.getByLabelText("Email"), "ada@");
    await settle();
    expect(invalid("Email")).toBe(false);
    await userEvent.click(screen.getByLabelText("Password"));
    await waitFor(() => expect(invalid("Email")).toBe(true));
    expect(invalid("Password")).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText("Password"));

    await userEvent.type(screen.getByLabelText("Email"), "@");
    await waitFor(() => expect(invalid("Email")).toBe(false));
});

test("pressing a button that isn't submit doesn't flag the field left behind", async () => {
    signInForm();
    await userEvent.click(screen.getByLabelText("Email"));
    await userEvent.click(screen.getByRole("button", { name: "New here? Create an account" }));
    await settle();
    expect(invalid("Email")).toBe(false);
});

test("switching window doesn't flag the focused field", async () => {
    signInForm();
    const email = screen.getByLabelText("Email");
    await userEvent.click(email);
    await userEvent.keyboard("a");
    fireEvent.focusOut(email);
    await settle();
    expect(invalid("Email")).toBe(false);
});

test("editing the password clears the confirmation's error", async () => {
    resetForm();
    await userEvent.type(screen.getByLabelText("New password"), "Correct horse 1!");
    await userEvent.type(screen.getByLabelText("Confirm password"), "other");
    await userEvent.click(screen.getByLabelText("Code"));
    await screen.findByText("The two passwords don't match.");
    await userEvent.type(screen.getByLabelText("New password"), "!");
    expect(screen.queryByText("The two passwords don't match.")).toBeNull();
});

test("a name of spaces is refused", async () => {
    signUpForm();
    await userEvent.type(screen.getByLabelText("Name"), "  ");
    await userEvent.tab();
    expect(await screen.findByText("This can't be blank.")).toBeTruthy();
});
