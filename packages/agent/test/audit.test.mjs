import { test } from "node:test";
import assert from "node:assert/strict";
import { playing } from "./helpers.mjs";

const markdown = [
    "# Acquisition de matériel informatique",
    "",
    "## Article 1 : Objet",
    "",
    "Le présent cahier des charges a pour objet l'acquisition de 40 ordinateurs pour l'Université d'Oran.",
    "",
    "## Article 5 : Délai d'exécution",
    "",
    "Le délai d'exécution est fixé à 90 jours.",
    "",
    "## Article 12 : Livraison",
    "",
    "La livraison intervient dans un délai de 4 mois.",
    "",
    "## Article 14 : Pénalités",
    "",
    "Pénalités de retard : ……………",
].join("\n");

const fact = (id, value, quote = null) => ({ id, value, quote });
const at = (field, value, quote, section, lot = null) => ({ field, value, quote, section, lot });

test("facts and every occurrence of a field are kept, each where the document really has it", async () => {
    const { agent, heard } = playing({
        tool: "record",
        given: {
            facts: [
                fact("buyer", "administration", "l'Université d'Oran"),
                fact("nature", "supplies"),
                fact("personalData", false),
            ],
            fields: [
                // The right words under the wrong heading: the place is found from the words.
                at("subject", "acquisition de 40 ordinateurs", "acquisition de 40 ordinateurs", "Article 5"),
                at("executionPeriod", 90, "fixé à 90 jours", "Article 5 : Délai d'exécution"),
                at("executionPeriod", 120, "dans un délai de 4 mois", "Article 12 : Livraison"),
                at("latePenalties", null, "Pénalités de retard : ……………", "Article 14 : Pénalités"),
            ],
        },
    });
    const read = await agent.audit({ markdown, locale: "fr" });
    assert.deepEqual(read.facts, {
        buyer: { value: "administration", quote: "l'Université d'Oran" },
        nature: { value: "supplies", quote: null },
        personalData: { value: false, quote: null },
    });
    assert.equal(read.fields.subject[0].section, "Article 1 : Objet");
    assert.deepEqual(
        read.fields.executionPeriod.map(({ value, section }) => [value, section]),
        [
            [90, "Article 5 : Délai d'exécution"],
            [120, "Article 12 : Livraison"],
        ],
    );
    assert.equal(read.fields.latePenalties[0].value, null);
    // The model is told what to look for, from the catalogue.
    assert.match(heard.prompts[0], /performanceBondPercent \(percent\)/);
    assert.match(heard.prompts[0], /brandNamed \(text\): Each place a requirement names a brand/);
    assert.match(heard.prompts[0], /procedure: the award procedure/);
});

test("what doesn't hold is sent back to be corrected, and what does is kept", async () => {
    const { agent, heard } = playing(
        {
            tool: "record",
            given: {
                facts: [fact("buyer", "ministry"), fact("colour", "blue")],
                fields: [
                    at("executionPeriod", "90 jours", "fixé à 90 jours", "Article 5"),
                    at("subject", "ordinateurs", "acquisition de 50 ordinateurs", "Article 1"),
                    at("acceptance", "PV", "PV de réception", "Article 9"),
                    at("disputes", "tribunal", "tribunal", "Article 20"),
                    at("latePenalties", null, "Pénalités de retard : ……………", "Article 14"),
                ],
            },
        },
        {
            tool: "record",
            given: {
                facts: [fact("buyer", "administration")],
                fields: [at("executionPeriod", 90, "fixé à 90 jours", "Article 5")],
            },
        },
    );
    const read = await agent.audit({ markdown, locale: "fr" });
    const sentBack = heard.answers[0];
    assert.match(sentBack, /`buyer` is one of administration, publicCompany, private/);
    assert.match(sentBack, /"colour" isn't a fact/);
    assert.match(sentBack, /`executionPeriod` is days: its value is a JSON number/);
    assert.match(sentBack, /"acquisition de 50 ordinateurs" isn't in the document word for word/);
    assert.match(sentBack, /"PV de réception" isn't in the document word for word/);
    assert.deepEqual(Object.keys(read.fields).sort(), ["executionPeriod", "latePenalties"]);
    assert.equal(read.facts.buyer.value, "administration");
});

test("silence is not a sound document: a run that records nothing fails", async () => {
    const { agent } = playing("I read it.", "Still reading.");
    await assert.rejects(agent.audit({ markdown, locale: "fr" }), /recorded nothing/);
});

test("a text without any heading has nothing to read and calls no model", async () => {
    const { agent, heard } = playing();
    const read = await agent.audit({ markdown: "", locale: "fr" });
    assert.deepEqual(read, { facts: {}, fields: {} });
    assert.equal(heard.runs.length, 0);
});
