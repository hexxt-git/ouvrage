import type { Background } from "@ouvrage/agent";
import { PRESETS, type Locale, type PresetId } from "@ouvrage/shared";
import { libraryFor } from "./library.js";
import type { Website } from "./providers/website.js";
import type { Samples } from "./samples.js";
import type { Db } from "./store/db.js";
import { organizationDetails } from "./store/organizations.js";
import { findProject } from "./store/projects.js";

/**
 * What the agent knows before it starts on a project: the company, its rules, the project and where to look.
 * `except` is the document it works on.
 */
export async function background(
    {
        db,
        organizationId,
        samples,
        website,
    }: { db: Db; organizationId: string; samples: Samples; website?: Website },
    projectId: string,
    locale: Locale,
    except?: string,
): Promise<Background> {
    const [company, project] = await Promise.all([
        organizationDetails(db, organizationId),
        findProject(db, organizationId, projectId, samples),
    ]);
    const preset = company?.preset as PresetId | null | undefined;
    return {
        locale,
        company: {
            name: company?.name ?? "",
            industries: company?.industries ?? [],
            rules: preset ? [...PRESETS[preset].rules] : [],
        },
        project: {
            name: project?.name ?? "",
            client: project?.client ?? "",
            brief: project?.brief ?? "",
            people: project?.people ?? [],
        },
        ...(website && { openPage: website.open }),
        library: libraryFor(db, { organizationId, projectId, locale, except }),
    };
}
