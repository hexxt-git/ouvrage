import {
    withoutPendingImages,
    type DocumentKind,
    type DraftPreviewSection,
    type ProjectDetails,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { publish } from "../live.js";
import type { Db } from "../store/db.js";
import { insertDocument } from "../store/documents.js";
import { memberUserIds } from "../store/organizations.js";
import type { Desk } from "./stored.js";

const markdownOf = (title: string, draft: DraftPreviewSection[] | null) =>
    [
        `# ${title}`,
        ...(draft ?? []).flatMap(({ heading, markdown }, index) => [
            `## ${index + 1}. ${heading}`,
            withoutPendingImages(markdown),
        ]),
    ]
        .filter(Boolean)
        .join("\n\n");

/** Stores a new document of a project and tells everyone. */
export async function storeDocument(
    tx: Db,
    { organizationId, userId, session }: Pick<Desk, "organizationId" | "userId" | "session">,
    projectId: string,
    document: { title: string; kind: DocumentKind; markdown: string },
) {
    const { id, title } = await insertDocument(tx, userId, { projectId, ...document });
    await audit(tx, { organizationId, actor: session.user, action: "document.created", subject: title });
    await publish(tx, {
        userIds: await memberUserIds(tx, organizationId),
        event: { type: "projects.changed", organizationId },
    });
    return { id, title };
}

/** Makes the draft a document of the project: a sample project's goes with the samples, any other is stored. */
export async function keepDocument(
    tx: Db,
    desk: Pick<Desk, "samples" | "organizationId" | "userId" | "session">,
    project: ProjectDetails,
    { title, kind, draft }: { title: string; kind: DocumentKind; draft: DraftPreviewSection[] | null },
) {
    const document = { title, kind, markdown: markdownOf(title, draft) };
    const { samples } = desk;
    if (samples.project(project.id)) return { id: samples.addDocument(project, document)!.id, title };
    return storeDocument(tx, desk, project.id, document);
}
