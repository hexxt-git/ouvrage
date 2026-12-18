import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import type { Person, ProjectTask } from "@ouvrage/shared";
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
    expect(screen.getAllByText("1 of 4 approved").length).toBeGreaterThan(0);
});

test("a project opens on what waits on you, and the other lists are a tab away", async () => {
    showProject("kora");
    expect(await screen.findByRole("heading", { name: "5 questions to answer" })).toBeTruthy();
    const review = screen.getByRole("link", { name: "Review: Review Patient records system" });
    expect(review.getAttribute("href")).toMatch(/^\/projects\/kora\/documents\/./);
    expect(screen.queryByRole("button", { name: /^Remind/ })).toBeNull();
    // The entry called "closed" lists the tabs that aren't open; it isn't a control.
    for (const entry of agent.snapshot().filter(({ component }) => component !== "closed"))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    await userEvent.click(screen.getByRole("tab", { name: "On others 5" }));
    expect(await screen.findByRole("button", { name: /^Remind/ })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /^Open: / }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: "5 questions to answer" })).toBeNull();
});

test("a project without documents asks for the first one, with no empty lists", async () => {
    showProject("sahara");
    expect(await screen.findByRole("heading", { name: "No documents yet" })).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "New document" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/projects/sahara/new"]);
    expect(screen.queryByRole("tab")).toBeNull();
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
        "projects.get": () => ({ ...sampleProject("sahara", ME)!, interviews }),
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
    await userEvent.click(await screen.findByRole("button", { name: "Restore" }));
    expect(await screen.findByRole("link", { name: "New document" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
});

test("an agent can change a project's details", async () => {
    showProject("kora");
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Kora Hospital Network" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit details" }));
    await screen.findByRole("dialog", { name: "Project details" });
    const result = await agent.act({
        steps: [
            { ref: "Project name", action: "setValue", args: ["Kora Clinics"] },
            { ref: "Save", action: "press" },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Kora Clinics" })).toBeTruthy();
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

test("questions sent to people lead to where each side answers them, with no document yet", async () => {
    const from = { name: "Karim Belaïd", email: "member2@example.com" };
    const task = (list: "mine" | "others", person: Person): ProjectTask => ({
        id: list,
        list,
        type: "answer",
        document: { id: "", title: "", kind: "other" },
        count: 1,
        ask: {
            id: `ask-${list}`,
            interviewId: "first",
            questionId: "budget",
            prompt: `What budget, ${list}?`,
            from,
        },
        summary: "",
        person,
        at: new Date(),
    });
    const tasks = [task("mine", ME), task("others", from)];
    render(
        <>
            {withApp("/projects/sahara", {
                "projects.get": () => ({ ...sampleProject("sahara", ME)!, tasks }),
            })(
                () => (
                    <Single id="sahara" />
                ),
                {} as never,
            )}
        </>,
    );
    const answer = await screen.findByRole("link", { name: "Answer: What budget, mine?" });
    expect(answer.getAttribute("href")).toBe("/projects/sahara/answer/ask-mine");
    expect(screen.getByText(/Karim Belaïd asks/)).toBeTruthy();
    await userEvent.click(screen.getByRole("tab", { name: "On others 1" }));
    const open = await screen.findByRole("link", { name: "Open: What budget, others?" });
    expect(open.getAttribute("href")).toBe("/projects/sahara/new?interview=first&edit=budget");
});

test("an unknown task list in the URL falls back to yours", () => {
    expect(validateProjectView({ tasks: "lost" }).tasks).toBeUndefined();
    expect(validateProjectView({ tasks: "others" }).tasks).toBe("others");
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
