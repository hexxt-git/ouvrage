import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import type { DataSource } from "typeorm";
import type { FoundIssue } from "@ouvrage/agent";
import { exportDocument } from "@ouvrage/export";
import {
    FIRST_INTERVIEW,
    type AssistantMessage,
    type MemberRole,
    type OnboardingInput,
} from "@ouvrage/shared";
import { audit } from "./audit.js";
import { imageShelf } from "./images.js";
import { newState, type State } from "./interview/state.js";
import { publish } from "./live.js";
import type { Storage } from "./providers/storage.js";
import { userPrefix } from "./reading.js";
import { SEED_AUDITS } from "./seed-audits.js";
import { SEED_SOURCES } from "./seed-knowledge.js";
import { SEED_PROJECTS, type SeedInterview, type SeedProject } from "./seed-projects.js";
import { dateAudit, insertAudit, settleAudit } from "./store/audits.js";
import { saveInterviewState } from "./store/interviews.js";
import { storeIssues } from "./store/issues.js";
import { insertLog, type NewLog } from "./store/logs.js";
import {
    addMember,
    createOrganization,
    createVerifiedUser,
    memberUserIds,
    slugTaken,
    userIdByEmail,
} from "./store/organizations.js";
import { insertProject, setProjectArchived } from "./store/projects.js";
import {
    alreadyAdded,
    dateProject,
    dateSource,
    dateWorkspace,
    documentsOf,
    insertPastDocument,
    organizationIdBySlug,
    projectIdsByName,
    sortLog,
} from "./store/seed.js";
import { insertSource } from "./store/sources.js";

/** Recognises the seeded workspace, whatever it has been renamed to. */
export const SEED_SLUG = "atlas-conseil-demo";

const WORKSPACE: Omit<OnboardingInput, "jobTitle"> = {
    name: "Atlas Conseil",
    profile: {
        industries: ["consulting", "software"],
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

const DAY_MS = 24 * 3_600_000;
const WORKSPACE_DAYS_AGO = 21;

/** A file of the `seed` folder as it is written in a text. */
const SEED_IMAGE = /seed:([\w-]+\.(?:png|jpg))/g;

/** Stores the images of the seeded texts the first time each is needed. */
function imageWriter(storage: Storage, organizationId: string) {
    const shelf = imageShelf(storage, organizationId);
    const kept = new Map<string, Promise<string>>();
    const keep = async (name: string) =>
        shelf.keep(
            await readFile(new URL(`../seed/${name}`, import.meta.url)),
            name.endsWith(".png") ? "png" : "jpg",
        );
    return async (text: string) => {
        const addresses = new Map<string, string>();
        for (const [, name] of text.matchAll(SEED_IMAGE)) {
            if (!kept.has(name!)) kept.set(name!, keep(name!));
            addresses.set(name!, await kept.get(name!)!);
        }
        return text.replace(SEED_IMAGE, (_, name: string) => addresses.get(name)!);
    };
}

/** The state of an interview as its agent would have left it. */
function interviewOf({ locale, title, kind, needs, steps, question }: SeedInterview, at: Date): State {
    const person = (email: string) => {
        const { name } = SEED_PEOPLE.find((own) => own.email === email)!;
        return { name, email };
    };
    return {
        ...newState(locale),
        title,
        kind,
        needs,
        question,
        revision: steps.length,
        updatedAt: at.toISOString(),
        steps: steps.map(({ question, answer = null, sentTo }) => ({
            question,
            status: sentTo ? "assigned" : "answered",
            answer,
            assignees: sentTo ? [person(sentTo)] : [],
            source: null,
            declined: [],
            weighed: answer?.value ?? null,
            hiddenBy: null,
            sent: sentTo
                ? { id: randomUUID(), at: at.toISOString(), settledAt: null, asked: [sentTo] }
                : null,
            replies: {},
        })),
    };
}

/**
 * Gives the seeded workspace its projects, documents and knowledge base, with three weeks of history behind them.
 * Only what it was never given is added, documents of a project it has included, so it can run again after something
 * new is seeded. Returns how much was.
 */
export async function seedContent(db: DataSource, storage: Storage, slug = SEED_SLUG) {
    return db.transaction(async (tx) => {
        const organizationId = await organizationIdBySlug(tx, slug);
        if (!organizationId) throw new Error(`there is no workspace "${slug}" to fill`);
        const known = await alreadyAdded(
            tx,
            organizationId,
            "project.created",
            SEED_PROJECTS.map(({ name }) => name),
        );
        const knownSources = await alreadyAdded(
            tx,
            organizationId,
            "knowledge.added",
            SEED_SOURCES.map(({ title }) => title),
        );
        const knownDocuments = await alreadyAdded(
            tx,
            organizationId,
            "document.created",
            SEED_PROJECTS.flatMap(({ documents }) => documents.map(({ title }) => title)),
        );
        const projects: { project: SeedProject; id: string | null; documents: SeedProject["documents"] }[] =
            [];
        for (const project of SEED_PROJECTS) {
            const [id = null] = known.has(project.name)
                ? await projectIdsByName(tx, organizationId, [project.name])
                : [];
            if (known.has(project.name) && !id) continue;
            const documents = id
                ? project.documents.filter(({ title }) => !knownDocuments.has(title))
                : project.documents;
            if (!id || documents.length) projects.push({ project, id, documents });
        }
        const sources = SEED_SOURCES.filter(({ title }) => !knownSources.has(title));
        const knownAudits = await alreadyAdded(
            tx,
            organizationId,
            "audit.created",
            SEED_AUDITS.map(({ name }) => name),
        );
        const audits = SEED_AUDITS.filter(({ name }) => !knownAudits.has(name));
        if (!projects.length && !sources.length && !audits.length) return 0;

        const now = Date.now();
        const at = (daysAgo: number) => new Date(now - daysAgo * DAY_MS);
        const people = new Map<string, NewLog["actor"]>();
        for (const { name, email } of SEED_PEOPLE) {
            const id = await userIdByEmail(tx, email);
            if (!id) throw new Error(`${email} has no account`);
            people.set(email, { id, name });
        }
        const idOf = (email: string) => people.get(email)!.id;
        if (!known.size)
            await dateWorkspace(
                tx,
                organizationId,
                SEED_PEOPLE.map(({ email }) => idOf(email)),
                at(WORKSPACE_DAYS_AGO),
            );

        const log = (
            action: NewLog["action"],
            subject: string,
            { by, daysAgo }: { by: string; daysAgo: number },
        ) => insertLog(tx, { organizationId, actor: people.get(by)!, action, subject, at: at(daysAgo) });
        const withImages = imageWriter(storage, organizationId);

        const create = async (project: SeedProject) => {
            const { name, client, brief } = project;
            const memberIds = project.people.map(idOf);
            const { id } = await insertProject(tx, organizationId, idOf(project.by), {
                name,
                client,
                brief,
                memberIds,
            });
            await dateProject(tx, id, at(project.daysAgo));
            await log("project.created", name, project);
            return id;
        };

        for (const { project, id, documents } of projects) {
            const projectId = id ?? (await create(project));
            const written = new Map(
                (await documentsOf(tx, projectId)).map((document) => [document.title, document]),
            );
            for (const {
                title,
                kind,
                versions,
                submitted,
                approved,
                issues = [],
                messages = [],
                details = {},
            } of documents) {
                const id = await insertPastDocument(tx, {
                    projectId,
                    title,
                    kind,
                    status: approved ? "approved" : submitted ? "review" : "draft",
                    details,
                    messages: await Promise.all(
                        messages.map(async (message): Promise<AssistantMessage> => {
                            const answered = "answer" in message;
                            return {
                                id: randomUUID(),
                                from: answered ? "assistant" : "person",
                                text: answered ? message.answer : message.text,
                                quote: null,
                                edits: await Promise.all(
                                    ((answered && message.edits) || []).map(async (edit) => ({
                                        ...edit,
                                        id: randomUUID(),
                                        issueId: null,
                                        after: await withImages(edit.after),
                                        ...(edit.image && { image: await withImages(edit.image) }),
                                    })),
                                ),
                            };
                        }),
                    ),
                    versions: await Promise.all(
                        versions.map(async ({ by, daysAgo, markdown }) => ({
                            markdown: await withImages(markdown),
                            editorId: idOf(by),
                            savedAt: at(daysAgo),
                        })),
                    ),
                });
                written.set(title, { id, title, kind });
                const added = issues.flatMap(({ against, ...issue }): FoundIssue[] => {
                    if (!against) return [{ ...issue, against: null }];
                    const { title, section, quote } = against;
                    const document = written.get(title);
                    return document ? [{ ...issue, against: { document, section, quote } }] : [];
                });
                await storeIssues(tx, id, { added, changed: [], gone: [] });

                for (const [index, version] of versions.entries())
                    await log(index ? "document.edited" : "document.created", title, version);
                if (submitted) await log("document.submitted", title, submitted);
                if (approved) await log("document.approved", title, approved);
            }
            const { interview, archived } = project;
            if (archived && !id) {
                await setProjectArchived(tx, organizationId, projectId, true, at(archived.daysAgo));
                await log("project.archived", project.name, archived);
            }
            if (interview && !id)
                await saveInterviewState(
                    tx,
                    { organizationId, userId: idOf(interview.by), projectId, interviewId: FIRST_INTERVIEW },
                    interviewOf(interview, at(interview.daysAgo)),
                );
        }

        for (const source of sources) {
            const { title, by, daysAgo, file: name, locale, summary, markdown } = source;
            let file = null;
            if (name) {
                const { bytes, mime } = await exportDocument(
                    {
                        title,
                        kind: "other",
                        status: "approved",
                        version: null,
                        markdown,
                        locale,
                        company: WORKSPACE.name,
                        project: "",
                        client: "",
                        date: at(daysAgo),
                        preset: "corporate",
                    },
                    "pdf",
                );
                const key = `${userPrefix(idOf(by))}${randomUUID()}/${name}`;
                await storage.put(key, bytes, mime);
                file = { key, name, mime, size: bytes.length };
            }
            const id = await insertSource(tx, {
                organizationId,
                createdById: idOf(by),
                projectIds: await projectIdsByName(tx, organizationId, source.projects),
                title,
                file,
                status: "ready",
                markdown,
            });
            await dateSource(tx, id, { at: at(daysAgo), summary });
            await log("knowledge.added", title, source);
        }

        for (const seeded of audits) {
            const { name, title, by, daysAgo, locale, markdown, proposals, fields } = seeded;
            const { bytes, mime } = await exportDocument(
                {
                    title,
                    kind: "cdc",
                    status: "draft",
                    version: null,
                    markdown,
                    locale,
                    company: WORKSPACE.name,
                    project: "",
                    client: "",
                    date: at(daysAgo),
                    preset: "corporate",
                },
                "pdf",
            );
            const key = `${userPrefix(idOf(by))}${randomUUID()}/${name}`;
            await storage.put(key, bytes, mime);
            const id = await insertAudit(tx, {
                organizationId,
                createdById: idOf(by),
                name,
                key,
                mime,
                size: bytes.length,
            });
            await settleAudit(tx, id, {
                status: "ready",
                title,
                markdown,
                incomplete: null,
                proposals,
                fields,
            });
            await dateAudit(tx, id, at(daysAgo));
            await log("audit.created", name, seeded);
        }
        await sortLog(tx, organizationId);

        const userIds = await memberUserIds(tx, organizationId);
        await publish(tx, { userIds, event: { type: "projects.changed", organizationId } });
        await publish(tx, { userIds, event: { type: "sources.changed", organizationId } });
        await publish(tx, { userIds, event: { type: "audits.changed", organizationId } });
        await publish(tx, { userIds, event: { type: "log.added", organizationId } });
        return projects.length + sources.length + audits.length;
    });
}
