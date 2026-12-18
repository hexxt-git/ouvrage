import { test } from "node:test";
import assert from "node:assert/strict";
import { projectStatus } from "../dist/index.js";
import { sampleDocuments, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "../dist/samples.js";

test("the sample issues add up to what each sample project says, and nothing unwritten was edited", () => {
    for (const { id, issues } of SAMPLE_PROJECTS)
        assert.equal(SAMPLE_OVERVIEW.issues.filter((issue) => issue.project.id === id).length, issues, id);
    assert.ok(sampleDocuments().every(({ status }) => status !== "planned"));
});

test("a project's status follows from its documents and their open issues", () => {
    const documents = (...statuses) =>
        statuses.map((status, id) => ({ id, title: null, kind: "prd", status }));
    assert.equal(projectStatus([], 0), "notStarted");
    assert.equal(projectStatus(documents("planned", "planned"), 0), "notStarted");
    assert.equal(projectStatus(documents("approved", "planned"), 0), "inProgress");
    assert.equal(projectStatus(documents("approved", "approved"), 0), "complete");
    assert.equal(projectStatus(documents("approved", "approved"), 1), "attention");
});
