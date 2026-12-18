import { LOG_ACTIONS, LOG_PAGE_SIZE, logModuleOf, type LogAction, type LogModule } from "@ouvrage/shared";

/** A long made-up log, answering `logs.list` in stories and tests. */

const COUNT = 5000;
// The same people and addresses as the sample team.
const PEOPLE = [
    ["Amina Haddad", "amina@example.com"],
    ["Karim Belaïd", "member2@example.com"],
    ["Claire Dubois", "member3@example.com"],
    ["Yacine Mansouri", "member4@example.com"],
    ["Sofia Rossi", "member5@example.com"],
] as const;
const SUBJECTS: Partial<Record<LogAction, string[]>> = {
    "account.signedIn": ["Chrome · Windows", "Safari · Mac", "Safari · iPhone"],
    "account.signedOut": ["Chrome · Windows", "Edge · Windows"],
    "workspace.created": ["Atlas Énergie"],
    "workspace.renamed": ["Atlas Énergie", "Atlas Études"],
    "team.invited": ["new.colleague@example.com", "legal@example.com"],
    "team.invitationCanceled": ["late.reply@example.com"],
    "team.removed": ["Hugo Bernard", "Daniel Weber"],
    "team.promoted": ["Meriem Bensalem", "Rania Khelifi"],
    "team.demoted": ["Samir Ouali"],
    "team.jobTitleChanged": ["Legal counsel", "Project manager"],
};

/** A small seeded generator (mulberry32), so every load lists the same history. */
function seeded(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
    };
}

function generate() {
    const random = seeded(7);
    const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
    let at = Date.now();
    return Array.from({ length: COUNT }, (_, index) => {
        // Squared: bursts of activity with longer gaps between them.
        at -= random() ** 2 * 4 * 3_600_000;
        const action = pick(LOG_ACTIONS);
        const subjects = SUBJECTS[action];
        const [actorName, actorEmail] = pick(PEOPLE);
        return {
            id: String(COUNT - index),
            actorName,
            actorEmail,
            action,
            subject: subjects ? pick(subjects) : null,
            createdAt: new Date(at),
        };
    });
}

let all: ReturnType<typeof generate> | undefined;

export function sampleLogPage(input: unknown) {
    const { module, search, cursor } = input as {
        module?: LogModule;
        search?: string;
        cursor?: string | null;
    };
    all ??= generate();
    const needle = search?.toLowerCase() ?? "";
    const matching = all.filter(
        (entry) =>
            (!module || logModuleOf(entry.action) === module) &&
            `${entry.actorName}\n${entry.subject ?? ""}`.toLowerCase().includes(needle),
    );
    const rest = matching.filter((entry) => !cursor || Number(entry.id) < Number(cursor));
    const entries = rest.slice(0, LOG_PAGE_SIZE);
    return {
        entries,
        total: matching.length,
        next: rest.length > LOG_PAGE_SIZE ? entries.at(-1)!.id : null,
    };
}
