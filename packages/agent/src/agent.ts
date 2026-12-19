import { answerFrom } from "./answer-from.js";
import { assistDocument } from "./assist.js";
import { auditDocument } from "./audit.js";
import { agentConfigured } from "./config.js";
import type { Agent } from "./contract.js";
import { drawImage, type Draw } from "./draw-image.js";
import { importFile } from "./import-file.js";
import { listen } from "./listen.js";
import { nextStep } from "./next-step.js";
import { readFile } from "./read-file.js";
import { researchCompany } from "./research.js";
import { reviewDocument } from "./review.js";
import { runSession, type Run } from "./session.js";
import { searchWeb, type WebSearch } from "./web-search.js";
import { sortFile } from "./sort-file.js";
import { writeDocument } from "./write.js";

/** The agent over one way to run the model, one to draw and one to search the web. */
export const createAgent = (run: Run, draw: Draw, web: WebSearch): Agent => ({
    configured: agentConfigured,
    readFile: (input, options) => readFile(run, input, options),
    sortFile: (input, options) => sortFile(run, input, options),
    importFile: (input, options) => importFile(run, input, options),
    nextStep: (input, options) => nextStep(run, web, input, options),
    answerFrom: (input, options) => answerFrom(run, input, options),
    listen: (input, options) => listen(run, web, input, options),
    write: (input, options) => writeDocument(run, { draw, web }, input, options),
    review: (input, options) => reviewDocument(run, input, options),
    audit: (input, options) => auditDocument(run, input, options),
    research: (input, options) => researchCompany(run, input, options),
    assist: (input, options) => assistDocument(run, { draw, web }, input, options),
});

export const agent = createAgent(runSession, drawImage, searchWeb);
