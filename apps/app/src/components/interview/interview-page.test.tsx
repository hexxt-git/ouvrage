import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import type { Interview } from "@ouvrage/shared";
import { Ranking } from "@ouvrage/ui/ranking";
import { AppToaster } from "@/components/shell/app-toaster";
import { interviewHandlers } from "@/test/interviews";
import { withApp } from "@/test/stories";
import { upload } from "@/libs/upload";
import { InterviewPage } from "./interview-page";
import type { InterviewView } from "./interview-view";

vi.mock("@/libs/upload", () => ({ upload: vi.fn() }));
const agent = createAgent();
beforeEach(() => localStorage.clear());

type Handlers = ReturnType<typeof interviewHandlers>;

function show(
    options: Parameters<typeof interviewHandlers>[0] = {},
    { handlers = {} }: { handlers?: Partial<Handlers> } = {},
) {
    const onFinished = vi.fn();
    const onImported = vi.fn();
    function Page() {
        const [view, setView] = useState<InterviewView>({});
        return (
            <InterviewPage
                projectId="sahara"
                interviewId="first"
                view={view}
                onViewChange={setView}
                onFinished={onFinished}
                onImported={onImported}
            />
        );
    }
    const { unmount } = render(
        <>
            <AppToaster />
            {withApp("/projects/sahara/new", { ...interviewHandlers(options), ...handlers })(
                () => (
                    <Page />
                ),
                {} as never,
            )}
        </>,
    );
    return { onFinished, onImported, unmount };
}

const question = (name: string) => screen.findByRole("heading", { level: 2, name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

async function act(steps: Parameters<typeof agent.act>[0]["steps"]) {
    const result = await agent.act({ steps });
    expect(result.ok, result.error?.message).toBe(true);
}

test("an agent can answer, and every control has a name", async () => {
    show();
    await question("What do you need?");
    await act([
        { ref: "What do you need?", action: "setValue", args: ["We need 300 trucks."] },
        { ref: "Next", action: "press" },
    ]);
    await question("How will you get the trucks?");
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /Lease them for years/ }));
    await press("Next");
    await question("How will you choose the lessor?");
});

test("every input has named controls", async () => {
    for (let answered = 3; answered < 15; answered++) {
        const { container, unmount } = render(
            withApp("/projects/sahara/new", interviewHandlers({ answered }))(
                () => (
                    <InterviewPage
                        projectId="sahara"
                        interviewId="first"
                        view={{}}
                        onViewChange={() => {}}
                        onFinished={() => {}}
                        onImported={() => {}}
                    />
                ),
                {} as never,
            ),
        );
        await waitFor(() => expect(container.querySelector("[data-answer]")).toBeTruthy());
        // The "closed" entry lists the tabs that aren't open: it is no control.
        for (const entry of agent.snapshot().filter(({ component }) => component !== "closed"))
            expect(entry.label, `${entry.component} ${entry.ref} after ${answered}`).toBeTruthy();
        unmount();
    }
}, 20_000);

test("nothing is sent without an answer, and skipping moves on", async () => {
    const answer = vi.fn();
    show({}, { handlers: { "interviews.answer": answer } });
    await question("What do you need?");
    await press("Next");
    expect(await screen.findByText("Say what you need first, or give a file.")).toBeTruthy();
    expect(answer).not.toHaveBeenCalled();
});

test("nothing stands beside the questions until the kind is known", async () => {
    show();
    await question("What do you need?");
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByText("Document")).toBeNull();
});

test("what is required shows once the kind is known, the draft later", async () => {
    show({ answered: 2 });
    await question("How will you choose the supplier?");
    expect(screen.queryByRole("tab", { name: /Required/ })).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: /Open call for tenders/ }));
    await press("Next");
    expect(await screen.findByRole("tab", { name: /Required/ })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /Draft/ })).toBeNull();
});

test("changing an answer drops the ones it makes pointless and says so", async () => {
    show({ answered: 99 });
    await question("Enough to write the draft");
    const record = screen.getByRole("list", { name: "Your answers" });
    expect(within(record).getByText("When is the supplier paid?")).toBeTruthy();
    await userEvent.click(within(record).getByRole("button", { name: /How will you get the trucks/ }));
    await userEvent.click(await screen.findByRole("radio", { name: /Lease them for years/ }));
    await screen.findByText("Then: How long does the lease run?");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    await press("Done");
    await question("How long does the lease run?");
    expect(screen.queryByText("When is the supplier paid?")).toBeNull();
    expect((await screen.findAllByText(/no longer appl/)).length).toBeGreaterThan(0);
});

test("a question can be sent to several colleagues, but not to oneself", async () => {
    const handlers = interviewHandlers({ answered: 5 });
    const assign = vi.fn(handlers["interviews.assign"]);
    show({}, { handlers: { ...handlers, "interviews.assign": assign } });
    await question("What will the tankers carry?");
    await press("Send to a colleague");
    const people = await screen.findAllByRole("menuitemcheckbox");
    expect(people.length).toBeGreaterThan(1);
    expect(screen.queryByRole("menuitemcheckbox", { name: /Amina/ })).toBeNull();
    await userEvent.click(people[0]!);
    await userEvent.click(people[1]!);
    await userEvent.click(screen.getByRole("menuitem", { name: "Send to 2 people" }));
    await question("What should the trucks favour?");
    expect((assign.mock.calls[0]![0] as { emails: string[] }).emails).toHaveLength(2);
    expect(screen.getByText("Waiting")).toBeTruthy();
});

const useFile = (name: string) =>
    fireEvent.change(document.querySelector('input[type="file"]')!, {
        target: { files: [new File(["x"], name)] },
    });

test("a file fills in the question on screen, to be checked and sent by the person", async () => {
    const answer = vi.fn();
    const handlers = interviewHandlers({ answered: 3 });
    show(
        {},
        {
            handlers: {
                ...handlers,
                "interviews.answer": (input: unknown) => {
                    answer(input);
                    return handlers["interviews.answer"](input);
                },
            },
        },
    );
    await question("Which trucks, and how many of each?");
    useFile("fleet.xlsx");
    expect(await screen.findByText(/Filled in from this file/)).toBeTruthy();
    expect(
        screen.getByRole("heading", { level: 2, name: "Which trucks, and how many of each?" }),
    ).toBeTruthy();
    expect(answer).not.toHaveBeenCalled();
    await press("Remove fleet.xlsx");
    await press("Next");
    expect(await screen.findByText("Answer first, or skip the question.")).toBeTruthy();

    useFile("fleet.xlsx");
    await screen.findByText(/Filled in from this file/);
    await press("Next");
    await question("Where will they drive?");
    expect(answer.mock.calls[0]![0]).toMatchObject({ questionId: "fleet", source: "fleet.xlsx" });
    expect(screen.getByText("From fleet.xlsx")).toBeTruthy();
});

test("an entry of the knowledge base fills in the question, picked with the keyboard alone", async () => {
    const entry = {
        id: "c1",
        title: "Fleet inventory",
        projects: [],
        status: "ready",
        file: { name: "fleet.xlsx", size: 2048, mime: "text/plain" },
    };
    const handlers = interviewHandlers({ answered: 3 });
    const look = vi.fn(handlers["interviews.look"]);
    show(
        {},
        {
            handlers: {
                ...handlers,
                "interviews.look": look,
                "knowledge.sources": () => ({ entries: [entry], next: null, total: 1 }),
                "knowledge.entries": () => ({ entries: [], next: null, total: 0 }),
            } as Partial<Handlers>,
        },
    );
    await question("Which trucks, and how many of each?");
    screen.getByRole("button", { name: "Find it in a file" }).focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("option", { name: /Fleet inventory/ });
    expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "Search the knowledge base" }));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(look).toHaveBeenCalledTimes(1));
    expect(look.mock.calls[0]![0]).toMatchObject({
        questionId: "fleet",
        entry: { origin: "company", id: "c1" },
    });
    expect(await screen.findByText(/Filled in from this file/)).toBeTruthy();
});

test("a file that says nothing about the question leaves it as it was", async () => {
    show({ answered: 3 }, { handlers: { "interviews.look": async () => ({ answer: null }) } });
    await question("Which trucks, and how many of each?");
    useFile("menu.pdf");
    expect(await screen.findByText("Nothing in it answers this question.")).toBeTruthy();
});

const byAgent = (interview: Interview): Interview => ({ ...interview, scripted: false });

test("files are uploaded, and one that didn't get there is sent again", async () => {
    const stored = { key: "users/u1/k/fleet.xlsx", name: "fleet.xlsx", size: 1, mime: "text/plain" };
    vi.mocked(upload).mockRejectedValueOnce(new Error("down")).mockResolvedValue(stored);
    const handlers = interviewHandlers({ answered: 3, patch: byAgent });
    const look = vi.fn(handlers["interviews.look"]);
    show({}, { handlers: { ...handlers, "interviews.look": look } });
    await question("Which trucks, and how many of each?");
    useFile("fleet.xlsx");
    expect(await screen.findByText("It didn't go through.")).toBeTruthy();
    expect(look).not.toHaveBeenCalled();
    await press("Try again");
    expect(await screen.findByText(/Filled in from this file/)).toBeTruthy();
    expect(look.mock.calls[0]![0]).toMatchObject({ files: [stored] });
});

test("a file given first is the document, or what to write one from", async () => {
    const stored = { key: "users/u1/k/prd.pdf", name: "prd.pdf", size: 1, mime: "application/pdf" };
    vi.mocked(upload).mockReset().mockResolvedValue(stored);
    const handlers = interviewHandlers({ patch: byAgent });
    const attach = vi.fn(handlers["interviews.attach"]);
    let asked = 0;
    const bringIn = vi.fn((_: unknown) =>
        ++asked < 2 ? null : { id: "d7", title: "Fleet", incomplete: "2 pictures were not read" },
    );
    const { onImported } = show(
        {},
        { handlers: { ...handlers, "interviews.attach": attach, "interviews.importFile": bringIn } as never },
    );
    await question("What do you need?");
    useFile("prd.pdf");
    await question("What should become of this file?");
    await press("Back");
    await question("What do you need?");
    useFile("prd.pdf");
    await userEvent.click(await screen.findByRole("button", { name: /^Open it as the document/ }));
    await waitFor(() => expect(onImported).toHaveBeenCalledWith("d7"));
    expect(bringIn.mock.calls[0]![0]).toMatchObject({
        projectId: "sahara",
        file: { key: stored.key, name: "prd.pdf" },
    });
    expect(await screen.findByText("2 pictures were not read")).toBeTruthy();
    expect(attach).not.toHaveBeenCalled();
});

test("the agent tells what a file given first is, and the other way stays open", async () => {
    const stored = { key: "users/u1/k/a.pdf", name: "a.pdf", size: 1, mime: "application/pdf" };
    vi.mocked(upload).mockReset().mockResolvedValue(stored);
    const handlers = interviewHandlers({ patch: byAgent });
    const attach = vi.fn(handlers["interviews.attach"]);
    const role = vi.fn((_: unknown) => "document");
    const given = { ...handlers, "interviews.attach": attach, "interviews.sortFiles": role } as never;
    const { onImported, unmount } = show({}, { handlers: given });
    await question("What do you need?");
    useFile("a.pdf");
    await waitFor(() => expect(onImported).toHaveBeenCalledWith("d1"));
    expect(attach).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: "Write a new one" }));
    await waitFor(() => expect(attach).toHaveBeenCalledTimes(1));
    unmount();

    role.mockReturnValue("material");
    const fresh = interviewHandlers({ patch: byAgent })["interviews.get"];
    show({}, { handlers: { ...(given as object), "interviews.get": fresh } as never });
    await question("What do you need?");
    useFile("a.pdf");
    await waitFor(() => expect(attach).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: "Open as document" })).toBeTruthy();
});

test("a file given first can be used for the questions, and a question sent back says why", async () => {
    vi.mocked(upload).mockReset().mockResolvedValue({ key: "k", name: "prd.pdf", size: 1, mime: "" });
    const handlers = interviewHandlers({
        patch: (interview) => byAgent({ ...interview, note: "One sentence is enough." }),
    });
    const attach = vi.fn(handlers["interviews.attach"]);
    show({}, { handlers: { ...handlers, "interviews.attach": attach } });
    expect(await screen.findByText("One sentence is enough.")).toBeTruthy();
    useFile("prd.pdf");
    await userEvent.click(await screen.findByRole("button", { name: /^Write a new one from it/ }));
    await waitFor(() => expect(attach).toHaveBeenCalled());
});

test("while the agent thinks nothing can be sent, and the next question comes by itself", async () => {
    let thinking = true;
    const handlers = interviewHandlers({
        answered: 3,
        patch: (interview) => ({
            ...byAgent(interview),
            thinking,
            question: thinking ? null : interview.question,
        }),
    });
    show({}, { handlers });
    expect(await screen.findByText("Choosing the next question")).toBeTruthy();
    expect(screen.queryByText("Enough to write the draft")).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Next" }).disabled).toBe(true);
    thinking = false;
    expect(
        await screen.findByRole(
            "heading",
            { level: 2, name: "Which trucks, and how many of each?" },
            { timeout: 6000 },
        ),
    ).toBeTruthy();
}, 10_000);

test("the rest is thought through once a corrected answer is closed, not before", async () => {
    const handlers = interviewHandlers({ answered: 5, patch: byAgent });
    const rethink = vi.fn(handlers["interviews.rethink"]);
    show({}, { handlers: { ...handlers, "interviews.rethink": rethink } });
    const record = await screen.findByRole("list", { name: "Your answers" });
    const open = () =>
        userEvent.click(within(record).getByRole("button", { name: /How will you get the trucks/ }));
    await open();
    await press("Done");
    await open();
    await userEvent.click(await screen.findByRole("radio", { name: /Lease them for years/ }));
    expect(rethink).not.toHaveBeenCalled();
    await press("Done");
    await waitFor(() => expect(rethink).toHaveBeenCalledTimes(1));
});

test("finishing asks until the document is written", async () => {
    const finish = vi.fn();
    finish.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "d2", title: "Trucks" });
    const { onFinished } = show(
        {},
        { handlers: { ...interviewHandlers({ answered: 99, patch: byAgent }), "interviews.finish": finish } },
    );
    await question("Enough to write the draft");
    await press("Write the draft");
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith("d2"));
    expect(finish).toHaveBeenCalledTimes(2);
});

test("a failed answer stays in its field", async () => {
    show(
        {},
        {
            handlers: {
                "interviews.answer": () => {
                    throw { error: { code: -32603, message: "down", data: { httpStatus: 500 } } };
                },
            },
        },
    );
    await question("What do you need?");
    await type("300 trucks");
    await press("Next");
    expect(await screen.findByText(/That didn't go through/)).toBeTruthy();
    expect(written()).toBe("300 trucks");
});

const type = (text: string) => act([{ ref: "What do you need?", action: "setValue", args: [text] }]);
const written = () => screen.getByRole("textbox", { name: "What do you need?" }).textContent;

test("what is typed and not sent is on the server, and back after a reload", async () => {
    const handlers = interviewHandlers();
    const { unmount } = show({}, { handlers });
    await question("What do you need?");
    await type("300 **trucks**");
    unmount();
    await waitFor(() => expect(localStorage.length).toBe(0));
    show({}, { handlers });
    await question("What do you need?");
    expect(written()).toBe("300 trucks");
});

test("without a connection nothing is lost: it stays on the device until the server has it", async () => {
    const handlers = interviewHandlers();
    const down = () => {
        throw new Error("offline");
    };
    const offline = show({}, { handlers: { ...handlers, "interviews.keep": down } });
    await question("What do you need?");
    await type("300 trucks");
    expect(await screen.findByText(/The server can't be reached/)).toBeTruthy();
    offline.unmount();

    const keep = vi.fn(handlers["interviews.keep"]);
    show({}, { handlers: { ...handlers, "interviews.keep": keep } });
    await question("What do you need?");
    expect(written()).toBe("300 trucks");
    await waitFor(() => expect(keep).toHaveBeenCalled());
    await waitFor(() => expect(localStorage.length).toBe(0));
    expect(screen.queryByText(/The server can't be reached/)).toBeNull();
});

const say = async (text: string) => {
    const ref = "Or say anything: another answer, a change, a question";
    await act([{ ref, action: "setValue", args: [text] }]);
    await press("Send");
};

test("anything can be said beside the question, which stays with what was picked", async () => {
    show({ answered: 1 });
    await question("How will you get the trucks?");
    await userEvent.click(screen.getByRole("radio", { name: /Lease them for years/ }));
    await say("Every truck needs a GPS tracker.");
    expect(await screen.findByText(/Noted\. It goes in the document/)).toBeTruthy();
    expect(screen.getByText("Every truck needs a GPS tracker.")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /Lease them for years/ })).toHaveProperty(
        "ariaChecked",
        "true",
    );
    await press("Next");
    await question("How will you choose the lessor?");
    expect(screen.getByText("Every truck needs a GPS tracker.")).toBeTruthy();
});

test("a document that exists is offered beside the question, which can still be answered", async () => {
    const offer = {
        type: "open",
        document: { id: "d9", title: "Fleet 2025", kind: "cdc", project: { id: "sahara", name: "Sahara" } },
        prompt: "Make it 500 trucks",
        reason: "You already have a document on this fleet.",
    } as const;
    const lookUps = [{ id: "s", type: "search" as const, query: "trucks", found: [] }];
    show({ answered: 1, patch: (interview) => ({ ...interview, offer, lookUps }) });
    await question("How will you get the trucks?");
    expect(screen.getByText("You already have a document on this fleet.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Looked up 1 thing/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Open it" }));
    expect(localStorage.getItem("unsent:request:d9")).toContain("Make it 500 trucks");
});

test("what couldn't be sent stays, and is sent again", async () => {
    const handlers = interviewHandlers({ answered: 3 });
    const send = vi.fn(handlers["interviews.say"]).mockImplementationOnce(() => {
        throw { error: { code: -32603, message: "down", data: { httpStatus: 500 } } };
    });
    show({}, { handlers: { ...handlers, "interviews.say": send } });
    await question("Which trucks, and how many of each?");
    await say("Only new trucks");
    expect(await screen.findByText("It wasn't sent.")).toBeTruthy();
    await press("Try again");
    expect(await screen.findByText(/Noted\. It goes in the document/)).toBeTruthy();
});

test("the end writes the document", async () => {
    const { onFinished } = show({ answered: 99 });
    await question("Enough to write the draft");
    await press("Write the draft");
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith("d1"));
});

test("a ranking moves by its arrows, by the keys and by an agent", async () => {
    const order = () => screen.getAllByRole("listitem").map((item) => item.textContent!.replace(/\d/, ""));
    function Page() {
        const [value, setValue] = useState(["Price", "Range", "Warranty"]);
        return (
            <Ranking
                aria-label="What counts"
                value={value}
                onValueChange={setValue}
                labels={(item) => ({ grip: `Move ${item}`, up: `${item} up`, down: `${item} down` })}
            />
        );
    }
    render(<Page />);
    await press("Warranty up");
    expect(order()).toEqual(["Price", "Warranty", "Range"]);
    await press("Price up");
    expect(order()).toEqual(["Price", "Warranty", "Range"]);

    screen.getByRole("button", { name: "Move Price" }).focus();
    await userEvent.keyboard(" {ArrowDown} ");
    expect(order()).toEqual(["Warranty", "Price", "Range"]);

    await act([{ ref: "What counts", action: "move", args: ["Range", 0] }]);
    await waitFor(() => expect(order()).toEqual(["Range", "Warranty", "Price"]));
});

test("once there is a draft it can be saved as it is, with a question still up", async () => {
    const finish = vi.fn(() => ({ id: "d3", title: "Trucks" }));
    const { onFinished } = show(
        {},
        { handlers: { ...interviewHandlers({ answered: 9, patch: byAgent }), "interviews.finish": finish } },
    );
    await screen.findByRole("tab", { name: "Draft" });
    expect(screen.queryByRole("link", { name: "Continue later" })).toBeNull();
    await act([{ ref: "Save as is", action: "press" }]);
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith("d3"));
});

test("without a draft there is only the way out, and an interview that became a document opens it", async () => {
    const { unmount } = show({ answered: 5 });
    expect(await screen.findByRole("link", { name: "Continue later" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save as is" })).toBeNull();
    unmount();
    const { onFinished } = show({ answered: 9, patch: (interview) => ({ ...interview, documentId: "d4" }) });
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith("d4"));
});
