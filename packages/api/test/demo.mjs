/** Turns a workspace into a demo, or back: only a demo has the samples and the scripted interview. */
export const setDemo = (db, organizationId, demo = true) =>
    db.query(
        `INSERT INTO "organization_profile" ("organizationId", "industries", "goal", "standards", "demo")
         VALUES ($1, '{other}', 'speed', 'builtin', $2)
         ON CONFLICT ("organizationId") DO UPDATE SET "demo" = EXCLUDED."demo"`,
        [organizationId, demo],
    );
