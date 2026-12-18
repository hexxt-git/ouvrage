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

/** Makes the draft a document of the project: a sample project's goes with the samples, any other is stored. */
export async function keepDocument(
    tx: Db,
    {
        samples,
        organizationId,
        userId,
        session,
    }: Pick<Desk, "samples" | "organizationId" | "userId" | "session">,
    project: ProjectDetails,
    { title, kind, draft }: { title: string; kind: DocumentKind; draft: DraftPreviewSection[] | null },
) {
    const document = { title, kind, markdown: markdownOf(title, draft) };
    const { name, email } = session.user;
    if (samples.project(project.id, { name, email }))
        return { id: samples.addDocument(organizationId, project, document)!.id, title };
    const { id } = await insertDocument(tx, userId, { projectId: project.id, ...document });
    await audit(tx, { organizationId, actor: session.user, action: "document.created", subject: title });
    await publish(tx, {
        userIds: await memberUserIds(tx, organizationId),
        event: { type: "projects.changed", organizationId },
    });
    return { id, title };
}
