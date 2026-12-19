import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import type { ProjectQuestion } from "@ouvrage/shared";
import { sampleProject } from "@ouvrage/shared/samples";
import { AppToaster } from "@/components/shell/app-toaster";
import { projectHandlers } from "@/test/projects";
import { LOADING, ME, withApp } from "@/test/stories";
import { ProjectPage } from "./project-page";
import { validateProjectView, type ProjectView } from "./project-view";
import { ProjectsPage } from "./projects-page";
import { validateProjectsView, type ProjectsView } from "./projects-view";

const agent = createAgent();

function Projects({ initial }: { initial: ProjectsView }) {
    const [view, setView] = useState(initial);
    return <ProjectsPage view={view} onViewChange={setView} />;
}

function Single({ id }: { id: string }) {
    const [view, setView] = useState<ProjectView>({});
    return <ProjectPage id={id} view={view} onViewChange={setView} />;
}

const showProject = (id: string, handlers = {}) =>
    render(
        <>
            {withApp(`/projects/${id}`, handlers)(
                () => (
                    <>
                        <Single id={id} />
                        <AppToaster />
                    </>
                ),
                {} as never,
            )}
        </>,
    );

const show = (initial: ProjectsView = {}, handlers = projectHandlers()) =>
    render(
        <>
            {withApp("/projects", handlers)(
                () => (
                    <>
                        <Projects initial={initial} />
                        <AppToaster />
                    </>
                ),
                {} as never,
            )}
        </>,
    );

const names = () => screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

test("an agent can search and filter, and the counts follow the search", async () => {
    show();
    await waitFor(() => expect(names()).toHaveLength(5));
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    await userEvent.click(screen.getByRole("radio", { name: /Not started/ }));
    await waitFor(() => expect(names()).toEqual(["Sahara Fleet of 500 Trucks"]));

    const result = await agent.act({
        steps: [{ ref: "Search projects", action: "setValue", args: ["sahara group"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(names()).toEqual(["Sahara Fleet of 500 Trucks"]));
    expect(screen.getByRole("radio", { name: /Not started/ }).textContent).toContain("1");

    await userEvent.click(screen.getByRole("radio", { name: /Complete/ }));
    expect(await screen.findByText("No project matches.")).toBeTruthy();
});

test("further pages load as the list is scrolled to its end", async () => {
    show({}, projectHandlers(undefined, 2));
    await waitFor(() => expect(names()).toHaveLength(5));
    expect(new Set(names()).size).toBe(5);
});

test("each card leads to its project's page, which shows it", async () => {
    show();
    const card = await screen.findByRole("link", { name: /Kora Hospital Network/ });
    expect(card.getAttribute("href")).toBe("/projects/kora");
    showProject("kora");
    expect(await screen.findByRole("heading", { level: 1, name: "Kora Hospital Network" })).toBeTruthy();
    const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Projects" }).getAttribute("href")).toBe("/projects");
    expect(crumbs.getByText("Kora Hospital Network")).toBeTruthy();
    const row = screen.getByRole("link", { name: /Patient records system.*In review/ });
    expect(row.getAttribute("href")).toMatch(/^\/projects\/kora\/documents\/./);
});

test("a project opens on its documents, and its issues and files are a tab away", async () => {
    showProject("kora");
    expect(await screen.findByRole("heading", { name: "1 of 4 documents approved" })).toBeTruthy();
    expect(screen.getByText("5 issues are left to settle. 1 document is waiting for approval.")).toBeTruthy();
    expect(
        screen.getByRole("link", { name: /Patient records system.*To approve · 1 issue to settle/ }),
    ).toBeTruthy();
    // The entry called "closed" lists the tabs that aren't open; it isn't a control.
    for (const entry of agent.snapshot().filter(({ component }) => component !== "closed"))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    await userEvent.click(screen.getByRole("tab", { name: "Open issues 5" }));
    const issue = await screen.findByRole("link", { name: /No penalty clause for late handover/ });
    expect(issue.getAttribute("href")).toBe("/projects/kora/documents/kora-oran");
    expect(screen.queryByRole("link", { name: "Add" })).toBeNull();

    await userEvent.click(screen.getByRole("tab", { name: /^Files and notes/ }));
    expect(await screen.findByRole("link", { name: /Notes from the visit/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add" }).getAttribute("href")).toContain("project=kora");
});

test("a project without documents asks for the first one", async () => {
    showProject("sahara");
    expect(await screen.findByRole("heading", { name: "Start the first document" })).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "New document" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/projects/sahara/new"]);
    expect(screen.getByText("No documents yet")).toBeTruthy();
});

test("documents being prepared are listed with the others, each opened or deleted on its own", async () => {
    const discard = vi.fn();
    const prepared = (id: string, title: string | null) => ({
        id,
        title,
        kind: null,
        answers: 2,
        updatedAt: new Date(),
    });
    const interviews = [prepared("a", "Supply of 500 trucks"), prepared("b", null)];
    showProject("sahara", {
        ...projectHandlers(),
        "projects.get": () => ({ ...sampleProject("sahara")!, interviews }),
        "interviews.discard": discard,
    } as ReturnType<typeof projectHandlers>);
    const trucks = await screen.findByRole("link", { name: /Supply of 500 trucks.*Preparing/ });
    expect(trucks.getAttribute("href")).toBe("/projects/sahara/new?interview=a");
    expect(screen.getByRole("link", { name: /New document.*Preparing/ }).getAttribute("href")).toBe(
        "/projects/sahara/new?interview=b",
    );
    expect(screen.getByRole("link", { name: "New document" }).getAttribute("href")).toBe(
        "/projects/sahara/new",
    );
    await userEvent.click(screen.getByRole("button", { name: "Actions for Supply of 500 trucks" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await screen.findByRole("alertdialog");
    const refused = await agent.act({
        steps: [{ ref: "Delete “Supply of 500 trucks”?", action: "press", args: ["Delete it"] }],
    });
    expect(refused.ok).toBe(false);
    expect(discard).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete it" }));
    await waitFor(() => expect(discard).toHaveBeenCalledOnce());
    expect(discard.mock.calls[0]![0]).toEqual({ projectId: "sahara", interviewId: "a" });
});

test("archiving takes a project out of the list, with a way back from what says so", async () => {
    show();
    await waitFor(() => expect(names()).toHaveLength(5));
    await userEvent.click(screen.getByRole("button", { name: "Actions for Kora Hospital Network" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
    await waitFor(() => expect(names()).not.toContain("Kora Hospital Network"));
    await userEvent.click(screen.getByRole("radio", { name: /Archived/ }));
    await waitFor(() => expect(names()).toEqual(["Kora Hospital Network"]));
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(await screen.findByText(/^Nothing is archived/)).toBeTruthy();
});

test("an archived project can only be read and restored", async () => {
    const handlers = projectHandlers();
    handlers["projects.archive"]({ id: "kora", archived: true });
    showProject("kora", handlers);
    const restore = await screen.findByRole("button", { name: "Restore" });
    expect(screen.queryByRole("link", { name: "New document" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^(Edit|Change)/ })).toBeNull();
    await userEvent.click(restore);
    expect(await screen.findByRole("link", { name: "New document" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit what it is about" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
});

test("an agent can change a project's name, and its client where it is shown", async () => {
    showProject("kora");
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Kora Hospital Network" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Rename" }));
    await screen.findByRole("dialog", { name: "Rename the project" });
    const renamed = await agent.act({
        steps: [
            { ref: "Project name", action: "setValue", args: ["Kora Clinics"] },
            { ref: "Save", action: "press" },
        ],
    });
    expect(renamed.ok, renamed.error?.message).toBe(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Kora Clinics" })).toBeTruthy();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Edit the client or department" }));
    const changed = await agent.act({
        steps: [
            { ref: "Client or department", action: "setValue", args: ["Ministry of Health"] },
            { ref: "Save", action: "press" },
        ],
    });
    expect(changed.ok, changed.error?.message).toBe(true);
    expect(await screen.findByText("Ministry of Health")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Kora Clinics" })).toBeTruthy();
});

test("what a project is about is changed in place, and cancelling keeps what there was", async () => {
    const handlers = projectHandlers();
    const update = vi.fn(handlers["projects.update"]);
    showProject("kora", { ...handlers, "projects.update": update });
    const edit = () => screen.findByRole("button", { name: "Edit what it is about" });
    const write = (text: string) =>
        agent.act({ steps: [{ ref: "What it is about", action: "setValue", args: [text] }] });
    await userEvent.click(await edit());
    await screen.findByRole("textbox", { name: "What it is about" });
    expect((await write("Dropped")).ok).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Dropped")).toBeNull();
    expect(update).not.toHaveBeenCalled();

    await userEvent.click(await edit());
    await screen.findByRole("textbox", { name: "What it is about" });
    expect((await write("Twelve hospitals")).ok).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await edit();
    expect(screen.getByText("Twelve hospitals")).toBeTruthy();
    expect(update.mock.calls[0]![0]).toMatchObject({ id: "kora", brief: "Twelve hospitals" });
});

test("people are ticked on and off a project, and saved once the list closes", async () => {
    const handlers = projectHandlers();
    const setPeople = vi.fn(handlers["projects.setPeople"]);
    showProject("kora", { ...handlers, "projects.setPeople": setPeople });
    await userEvent.click(await screen.findByRole("button", { name: /people on this project/ }));
    const list = await screen.findByRole("list", { name: "People on this project" });
    await within(list).findByRole("checkbox", { name: "Nadir Saïdi" });
    const result = await agent.act({
        steps: [{ ref: "Nadir Saïdi", action: "setChecked", args: [true] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    expect(setPeople).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(setPeople).toHaveBeenCalledOnce());
    expect(setPeople.mock.calls[0]![0]).toEqual({ id: "kora", add: ["member10@example.com"], remove: [] });
});

test("deleting a project or a document waits for a person", async () => {
    const handlers = projectHandlers();
    const [project, document] = [vi.fn(handlers["projects.remove"]), vi.fn()];
    showProject("kora", { ...handlers, "projects.remove": project, "documents.remove": document });
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Patient records system" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await screen.findByRole("alertdialog");
    const refused = await agent.act({
        steps: [{ ref: "Delete “Patient records system”?", action: "press", args: ["Delete it"] }],
    });
    expect(refused.ok).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Delete it" }));
    await waitFor(() => expect(document).toHaveBeenCalledOnce());

    await userEvent.click(screen.getByRole("button", { name: "Actions for Kora Hospital Network" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete project" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete it" }));
    await waitFor(() => expect(project).toHaveBeenCalledOnce());
    expect(project.mock.calls[0]![0]).toEqual({ id: "kora" });
});

test("a question sent to you is answered from the project, and yours say who they wait for", async () => {
    const from = { name: "Karim Belaïd", email: "member2@example.com" };
    const question = (mine: boolean): ProjectQuestion => ({
        id: mine ? "ask" : "sent",
        interviewId: mine ? "theirs" : "first",
        questionId: "budget",
        prompt: mine ? "What budget?" : "Which depots?",
        title: "",
        documentId: null,
        from: mine ? from : ME,
        to: [mine ? ME : from],
        mine,
    });
    showProject("sahara", {
        ...projectHandlers(),
        "projects.get": () => ({
            ...sampleProject("sahara")!,
            questions: [question(true), question(false)],
            interviews: [{ id: "first", title: "Trucks", kind: null, answers: 2, updatedAt: new Date() }],
        }),
    } as ReturnType<typeof projectHandlers>);
    const answer = await screen.findByRole("link", { name: "Answer: What budget?" });
    expect(answer.getAttribute("href")).toBe("/projects/sahara/answer/ask");
    expect(screen.getByText("Karim Belaïd asks you")).toBeTruthy();
    expect(screen.getByText("Karim Belaïd is waiting for your answer.")).toBeTruthy();
    const trucks = screen.getByRole("link", { name: /Trucks.*Waiting for Karim Belaïd/ });
    expect(trucks.getAttribute("href")).toBe("/projects/sahara/new?interview=first");
    expect(screen.queryByText("Which depots?")).toBeNull();
});

test("an unknown list in the URL falls back to the documents", () => {
    expect(validateProjectView({ list: "lost" }).list).toBeUndefined();
    expect(validateProjectView({ list: "issues" }).list).toBe("issues");
});

test("an unknown status in the URL shows every project", () => {
    expect(validateProjectsView({ status: "lost" }).status).toBeUndefined();
    expect(validateProjectsView({ status: "attention" }).status).toBe("attention");
});

test("while they load the page says so instead of calling itself empty", async () => {
    show({}, LOADING as ReturnType<typeof projectHandlers>);
    expect(await screen.findByText("Loading…")).toBeTruthy();
    expect(screen.queryByText(/No projects yet/)).toBeNull();
});
