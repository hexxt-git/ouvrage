import { createContext, useContext, useState, type ReactNode } from "react";
import type { Decorator } from "@storybook/react-vite";
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    RouterProvider,
} from "@tanstack/react-router";
import { PreviewProvider } from "@/components/common/preview";
import type { TeamInvitation, TeamMember } from "@/components/team/team-table";
import { auditHandlers } from "./audits";
import { documentHandlers } from "./documents";
import { knowledgeHandlers } from "./knowledge";
import { sampleLogPage } from "./logs";
import { projectHandlers } from "./projects";
import { researchHandlers } from "./research";
import { tagHandlers } from "./tags";
import { testTrpc } from "./trpc";

const Content = createContext<ReactNode>(null);
const Slot = () => <PreviewProvider>{useContext(Content)}</PreviewProvider>;

/** A router that shows the story at every address, so links and `useNavigate` work without the routes. */
function storyRouter(path: string) {
    const root = createRootRoute();
    const index = createRoute({ getParentRoute: () => root, path: "/", component: Slot });
    const rest = createRoute({ getParentRoute: () => root, path: "$", component: Slot });
    return createRouter({
        routeTree: root.addChildren([index, rest]),
        history: createMemoryHistory({ initialEntries: [path] }),
    });
}

type Handlers = Parameters<typeof testTrpc>[0];

function AppProviders({
    path,
    handlers,
    children,
}: {
    path: string;
    handlers?: Handlers;
    children: ReactNode;
}) {
    const [{ wrapper: Api }] = useState(() =>
        testTrpc({
            "organizations.mine": () => ({ activeOrganizationId: "org_1", memberships: MEMBERSHIPS }),
            "organizations.create": () => ({ id: "org_1" }),
            "organizations.team": () => ({ members: MEMBERS, invitations: INVITATIONS }),
            "logs.list": sampleLogPage,
            ...projectHandlers(),
            ...documentHandlers(),
            ...tagHandlers(MEMBERS),
            ...knowledgeHandlers(),
            ...researchHandlers(),
            ...auditHandlers(),
            ...handlers,
        }),
    );
    const [router] = useState(() => storyRouter(path));
    return (
        <Api>
            <Content value={children}>
                <RouterProvider router={router as never} />
            </Content>
        </Api>
    );
}

/** The tRPC client and router the app's connected components need, answered with sample data. */
export const withApp =
    (path = "/", handlers?: Handlers): Decorator =>
    (Story) => (
        <AppProviders path={path} handlers={handlers}>
            <Story />
        </AppProviders>
    );

const never = () => new Promise(() => {});

/** Every query a page makes, never answered: the page as it loads. */
export const LOADING: Handlers = Object.fromEntries(
    [
        "organizations.mine",
        "organizations.team",
        "projects.list",
        "projects.recent",
        "projects.get",
        "documents.recent",
        "documents.list",
        "documents.get",
        "overview.get",
        "logs.list",
        "knowledge.sources",
        "knowledge.entries",
        "knowledge.entry",
        "knowledge.source",
        "knowledge.ofProject",
        "audits.list",
        "audits.get",
    ].map((path) => [path, never]),
);

export const ME = { id: "u1", name: "Amina Haddad", email: "amina@example.com" };

const MEMBERSHIPS = [
    { organizationId: "org_1", name: "Atlas Énergie", slug: "atlas", role: "admin" },
    { organizationId: "org_2", name: "Northwind", slug: "northwind", role: "member" },
];

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);

const PEOPLE = [
    ["Amina Haddad", "Head of procurement"],
    ["Karim Belaïd", "Business analyst"],
    ["Claire Dubois", null],
    ["Yacine Mansouri", "Project manager"],
    ["Sofia Rossi", "Legal counsel"],
    ["Thomas Meyer", "Solutions architect"],
    ["Lina Cherif", null],
    ["Omar Farouk", "Quality lead"],
    ["Emma Laurent", "Product manager"],
    ["Nadir Saïdi", "IT director"],
    ["Julie Martin", "Business analyst"],
] as const;

export const MEMBERS: TeamMember[] = PEOPLE.map(([name, jobTitle], index) => ({
    id: `m${index + 1}`,
    userId: `u${index + 1}`,
    name,
    email: index ? `member${index + 1}@example.com` : ME.email,
    role: index < 2 ? "admin" : "member",
    jobTitle,
    createdAt: day(-index * 9 - 3),
}));

export const INVITATIONS: TeamInvitation[] = [
    {
        id: "i1",
        email: "new.colleague@example.com",
        role: "member",
        createdAt: day(-1),
        expiresAt: day(6),
        inviterName: ME.name,
    },
    {
        id: "i2",
        email: "late.reply@example.com",
        role: "admin",
        createdAt: day(-20),
        expiresAt: day(-13),
        inviterName: ME.name,
    },
];
