/**
 * What the server pushes to signed-in clients over the live stream. Each event names what changed so
 * the client can invalidate the matching queries; rows are refetched, never trusted from the event.
 */
export type LiveEvent =
    | { type: "document.created"; id: string }
    | { type: "document.updated"; id: string }
    | { type: "document.deleted"; id: string };

/** An event addressed to the users who may see it. */
export type LiveEnvelope = { userIds: string[]; event: LiveEvent };
