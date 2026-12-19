/**
 * What the server pushes to signed-in clients over the live stream. Each event names what changed so
 * the client can invalidate the matching queries; rows are refetched, never trusted from the event.
 * Add each event type to this union and map it in `staleKeysFor`.
 */
export type LiveEvent =
    /** A workspace's members, invitations or profile changed. */
    | { type: "organization.changed"; organizationId: string }
    /** A workspace became a demo, or stopped being one: everything it shows changes. */
    | { type: "demo.changed"; organizationId: string }
    /** A workspace's log gained an entry. */
    | { type: "log.added"; organizationId: string }
    /** A workspace's projects changed. */
    | { type: "projects.changed"; organizationId: string }
    /** A document's text, status or title changed. */
    | { type: "document.changed"; organizationId: string; documentId: string }
    /** What is still to be found out for a document changed. */
    | { type: "questions.changed"; organizationId: string; documentId: string }
    /** The company's knowledge base changed, or a file given to a project was read. */
    | { type: "sources.changed"; organizationId: string }
    /** The interview of one project moved on by itself: its draft was written, or a colleague answered. */
    | { type: "interview.changed"; organizationId: string; projectId: string }
    /** A workspace's audits changed: one was added, read, confirmed or removed. */
    | { type: "audits.changed"; organizationId: string }
    /** The reading of a company's website moved on, for the person whose onboarding it is. */
    | { type: "research.changed" }
    /** The user joined, left or was removed from a workspace. */
    | { type: "memberships.changed" };

/** An event addressed to the users who may see it. */
export type LiveEnvelope = { userIds: string[]; event: LiveEvent };
