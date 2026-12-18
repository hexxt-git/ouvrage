import { hashPassword } from "better-auth/crypto";
import type { DataSource } from "typeorm";
import type { MemberRole, OnboardingInput } from "@ouvrage/shared";
import { audit } from "./audit.js";
import {
    addMember,
    createOrganization,
    createVerifiedUser,
    slugTaken,
    userIdByEmail,
} from "./store/organizations.js";

/** Recognises the seeded workspace, whatever it has been renamed to. */
export const SEED_SLUG = "atlas-conseil-demo";

const WORKSPACE: Omit<OnboardingInput, "jobTitle"> = {
    name: "Atlas Conseil",
    profile: {
        industries: ["consulting", "software"],
        teamSize: "11-50",
        goal: "standards",
        source: null,
        standards: "builtin",
        preset: "corporate",
    },
};

type SeedPerson = { name: string; email: string; role: MemberRole; jobTitle: string };

const FOUNDER: SeedPerson = {
    name: "Sara Amrani",
    email: "sara@example.com",
    role: "admin",
    jobTitle: "Head of product",
};
const COLLEAGUES: SeedPerson[] = [
    { name: "Karim Meziane", email: "karim@example.com", role: "admin", jobTitle: "Project director" },
    { name: "Leïla Rahmani", email: "leila@example.com", role: "member", jobTitle: "Business analyst" },
    { name: "Nadia Benali", email: "nadia@example.com", role: "member", jobTitle: "Product manager" },
    { name: "Yanis Tahar", email: "yanis@example.com", role: "member", jobTitle: "Software architect" },
];
export const SEED_PEOPLE = [FOUNDER, ...COLLEAGUES];

/** Creates the default workspace and its people; returns false when it is already there. */
export async function seedWorkspace(db: DataSource, password: string, slug = SEED_SLUG) {
    const passwordHash = await hashPassword(password);
    return db.transaction(async (tx) => {
        if (await slugTaken(tx, slug)) return false;
        const idOf = async ({ name, email }: SeedPerson) =>
            (await userIdByEmail(tx, email)) ?? (await createVerifiedUser(tx, { name, email, passwordHash }));

        const founderId = await idOf(FOUNDER);
        const { id: organizationId } = await createOrganization(
            tx,
            founderId,
            { ...WORKSPACE, jobTitle: FOUNDER.jobTitle },
            slug,
        );
        await audit(tx, {
            organizationId,
            actor: { id: founderId, name: FOUNDER.name },
            action: "workspace.created",
            subject: WORKSPACE.name,
        });
        for (const person of COLLEAGUES) {
            const userId = await idOf(person);
            await addMember(tx, { organizationId, userId, role: person.role, jobTitle: person.jobTitle });
            await audit(tx, {
                organizationId,
                actor: { id: userId, name: person.name },
                action: "team.joined",
            });
        }
        return true;
    });
}
