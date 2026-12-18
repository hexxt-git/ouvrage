import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import type { Person, ProjectTask } from "@ouvrage/shared";
import { sampleProject } from "@ouvrage/shared/samples";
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

const showProject = (id: string) =>
    render(
        <>
            {withApp(`/projects/${id}`)(
                () => (
                    <Single id={id} />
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
                    <Projects initial={initial} />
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

test("questions sent to people lead to where each side answers them, with no document yet", async () => {
    const from = { name: "Karim Belaïd", email: "member2@example.com" };
    const task = (list: "mine" | "others", person: Person): ProjectTask => ({
        id: list,
        list,
        type: "answer",
        document: { id: "", title: "", kind: "other" },
        count: 1,
        ask: { id: `ask-${list}`, questionId: "budget", prompt: `What budget, ${list}?`, from },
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
    expect(open.getAttribute("href")).toBe("/projects/sahara/new?edit=budget");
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
