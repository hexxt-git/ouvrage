import { publish } from "./live.js";
import type { Db } from "./store/db.js";
import { memberUserIds } from "./store/organizations.js";

/** A document's text, status, issues or conversation changed. `except` already shows it. */
export async function tellDocument(db: Db, organizationId: string, documentId: string, except?: string) {
    const userIds = await memberUserIds(db, organizationId);
    await publish(db, {
        userIds: userIds.filter((userId) => userId !== except),
        event: { type: "document.changed", organizationId, documentId },
    });
}

/** The list of questions of a document changed, for whoever has it open. */
export async function tellQuestions(db: Db, organizationId: string, documentId: string) {
    await publish(db, {
        userIds: await memberUserIds(db, organizationId),
        event: { type: "questions.changed", organizationId, documentId },
    });
}

/** What projects and the overview show changed: a status, or which issues are open. */
export async function tellProjects(db: Db, organizationId: string) {
    await publish(db, {
        userIds: await memberUserIds(db, organizationId),
        event: { type: "projects.changed", organizationId },
    });
}
