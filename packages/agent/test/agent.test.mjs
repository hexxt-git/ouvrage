import { test } from "node:test";
import assert from "node:assert/strict";
import {
    agentConfigured,
    agentModel,
    AgentNotConfiguredError,
    DEFAULT_AGENT_MODEL,
    draftDocument,
    kickoff,
    saveSectionTool,
} from "../dist/index.js";

const call = (tool, params) => tool.execute("call-1", params, undefined, undefined, undefined);

test("save_section adds a section, and saving its heading again replaces it", async () => {
    const draft = [];
    const seen = [];
    const tool = saveSectionTool(draft, (section) => seen.push(section.heading));

    await call(tool, { heading: " Goals ", body: "Ship it." });
    await call(tool, { heading: "Scope", body: "Web only." });
    const replaced = await call(tool, { heading: "Goals", body: "Ship it twice." });

    assert.deepEqual(draft, [
        { heading: "Goals", body: "Ship it twice." },
        { heading: "Scope", body: "Web only." },
    ]);
    assert.match(replaced.content[0].text, /Replaced/);
    assert.deepEqual(seen, ["Goals", "Scope", "Goals"]);
});

test("save_section refuses a blank heading", async () => {
    await assert.rejects(call(saveSectionTool([]), { heading: "  ", body: "x" }), /heading/);
});

test("the kickoff names the kind, the language and the brief", () => {
    const text = kickoff({ kind: "brd", title: "Payroll", brief: "Monthly runs", locale: "fr" });
    assert.match(text, /business requirements document/);
    assert.match(text, /French/);
    assert.match(text, /Monthly runs/);
});

test("the model is OpenRouter's DeepSeek flash by default and AGENT_MODEL overrides it", () => {
    assert.equal(agentModel().id, DEFAULT_AGENT_MODEL);
    assert.equal(agentModel().provider, "openrouter");
    assert.equal(agentModel("deepseek/other").id, "deepseek/other");
});

test("without an OpenRouter key the agent refuses before reaching the network", async () => {
    const saved = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    try {
        assert.equal(agentConfigured(), false);
        await assert.rejects(
            draftDocument({ kind: "prd", title: "x", brief: "", locale: "en" }),
            AgentNotConfiguredError,
        );
    } finally {
        if (saved !== undefined) process.env.OPENROUTER_API_KEY = saved;
    }
});
