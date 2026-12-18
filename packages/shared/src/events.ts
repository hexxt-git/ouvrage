/**
 * What the server pushes to signed-in clients over the live stream. Each event names what changed so
 * the client can invalidate the matching queries; rows are refetched, never trusted from the event.
 * Add each event type to this union and map it in `staleKeysFor`.
 */
export type LiveEvent =
    /** A workspace's members, invitations or profile changed. */
    | { type: "organization.changed"; organizationId: string }
    /** A workspace's log gained an entry. */
    | { type: "log.added"; organizationId: string }
    /** A workspace's projects changed. */
    | { type: "projects.changed"; organizationId: string }
    /** The user joined, left or was removed from a workspace. */
    | { type: "memberships.changed" };

/** An event addressed to the users who may see it. */
export type LiveEnvelope = { userIds: string[]; event: LiveEvent };
