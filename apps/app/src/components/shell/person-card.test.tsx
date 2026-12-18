import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { PersonCard } from "@ouvrage/ui/person-card";
import { Avatar, AvatarStack } from "@ouvrage/ui/table";

const PEOPLE = [
    { name: "Sara Amrani", email: "samrani@example.com" },
    { name: "Karim Meziane", email: "kmeziane@example.com" },
    { name: "Leïla Rahmani", email: "lrahmani@example.com" },
    { name: "Nadia Benali", email: "nbenali@example.com" },
];
const rest = (element: Element) => fireEvent.pointerOver(element, { pointerType: "mouse" });

test("resting on one of a group lists them all, past the three circles, and leaving hides them", async () => {
    render(
        <>
            <AvatarStack people={PEOPLE} />
            <p>Elsewhere</p>
            <PersonCard />
        </>,
    );
    expect(screen.queryByText("KM")).toBeTruthy();
    expect(screen.queryByText("LR")).toBeNull();
    rest(screen.getByText("+2"));
    for (const { email } of PEOPLE) expect(await screen.findByText(email)).toBeTruthy();

    rest(screen.getByText("Elsewhere"));
    rest(screen.getByText("lrahmani@example.com"));
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(screen.getByText("lrahmani@example.com")).toBeTruthy();

    rest(screen.getByText("Elsewhere"));
    await waitFor(() => expect(screen.queryByText("lrahmani@example.com")).toBeNull());
});

test("someone on their own shows alone, and a disc that only stands for an address shows nothing", async () => {
    render(
        <>
            <Avatar {...PEOPLE[0]!} />
            <Avatar name="a@example.com" email="a@example.com" />
            <PersonCard />
        </>,
    );
    expect(document.querySelectorAll("[data-people]")).toHaveLength(1);
    rest(screen.getByText("SA"));
    expect(await screen.findByText("samrani@example.com")).toBeTruthy();
});
