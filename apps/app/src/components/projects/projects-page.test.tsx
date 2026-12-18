import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { projectHandlers } from "@/test/projects";
import { LOADING, withApp } from "@/test/stories";
import { ProjectPage } from "./project-page";
import { ProjectsPage } from "./projects-page";
import { validateProjectsView, type ProjectsView } from "./projects-view";

const agent = createAgent();

function Projects({ initial }: { initial: ProjectsView }) {
    const [view, setView] = useState(initial);
    return <ProjectsPage view={view} onViewChange={setView} />;
}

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
    await waitFor(() => expect(names()).toEqual(["Sahara Logistics Portal"]));

    const result = await agent.act({
        steps: [{ ref: "Search projects", action: "setValue", args: ["sahara group"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(names()).toEqual(["Sahara Logistics Portal"]));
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
    const card = await screen.findByRole("link", { name: /Kora Analytics Dashboard/ });
    expect(card.getAttribute("href")).toBe("/projects/kora");
    render(
        <>
            {withApp("/projects/kora")(
                () => (
                    <ProjectPage id="kora" />
                ),
                {} as never,
            )}
        </>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Kora Analytics Dashboard" })).toBeTruthy();
    expect(screen.getByText("Scheduled reports")).toBeTruthy();
    expect(screen.getAllByText("1 of 4 approved").length).toBeGreaterThan(0);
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
