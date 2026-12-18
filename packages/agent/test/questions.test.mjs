import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestion, isIn, languageOf, valueFor, wordsFor } from "../dist/questions.js";

const now = new Date("2026-12-18T00:00:00Z");
const build = (input, more = {}, { taken = [], needs = [], locale = "fr" } = {}) =>
    buildQuestion(
        { id: "some subject", prompt: "Quel est le besoin ?", input, ...more },
        { taken, needs, locale, now },
    );
const refused = (input, message, more, known) => assert.throws(() => build(input, more, known), message);

test("a choice gets values of its own, and an option for anything else becomes `other`", () => {
    const { id, input } = build({
        type: "choice",
        options: [
            { label: "Les acheter", hint: "Ils sont à vous." },
            { label: "Les louer" },
            { label: "Autre" },
        ],
    });
    assert.equal(id, "some-subject");
    assert.deepEqual(input, {
        type: "choice",
        options: [
            { value: "les-acheter", label: "Les acheter", hint: "Ils sont à vous." },
            { value: "les-louer", label: "Les louer" },
        ],
        multiple: false,
        other: true,
    });
    refused({ type: "choice", options: [{ label: "Seul" }] }, /2 to 8/);
    refused({ type: "choice", options: [{ label: "Même" }, { label: "même" }] }, /twice/);
});

test("amounts, timelines and shares must hold together", () => {
    refused({ type: "amount", unit: "DZD", min: 10, max: 5, step: 1 }, /over `min`/);
    refused({ type: "amount", unit: "DZD", min: 0, max: 10, step: 0 }, /step/);
    refused({ type: "amount", unit: "", min: 0, max: 10, step: 1 }, /unit/);
    refused(
        { type: "amount", unit: "DZD", min: 0, max: 10, step: 1, per: { count: 0, unit: "DZD", label: "x" } },
        /per\.count/,
    );
    refused({ type: "timeline", milestones: ["A", "B"], from: "2027-13", to: "2028-01" }, /months/);
    refused({ type: "timeline", milestones: ["A", "B"], from: "2024-01", to: "2025-01" }, /past/);
    refused(
        { type: "timeline", milestones: ["2027-01", "2027-02"], from: "2027-01", to: "2028-01" },
        /names/,
    );
    refused({ type: "shares", items: ["A", "B"], unit: "%", total: 100, step: 7 }, /multiple/);
    refused({ type: "slider" }, /There is no "slider"/);
});

test("a question asked before, for no need, or in the other language is refused", () => {
    const text = { type: "text" };
    refused(text, /already asked/, {}, { taken: [{ id: "some-subject", prompt: "?" }] });
    refused(text, /already asked, as "x"/, {}, { taken: [{ id: "x", prompt: "Quel est le besoin" }] });
    refused(text, /must be one of: price/, { need: "dates" }, { needs: ["price"] });
    refused(text, /in French/, { prompt: "Who will look after the trucks and for how long?" });
    refused(
        text,
        /in English/,
        { help: "It decides which of the rules apply to the tender." },
        { locale: "en" },
    );
    assert.equal(build(text, { need: "price" }, { needs: ["price"] }).needId, "price");
    assert.ok(isIn("en", "RN1, In Salah"));
    assert.deepEqual(
        [
            "Who should check the delivery with me?",
            "Rends cette phrase plus précise pour les candidats",
            "OK",
        ].map(languageOf),
        ["en", "fr", null],
    );
});

test("a suggestion is checked like an answer", () => {
    const shares = { type: "shares", items: ["Prix", "Délai"], unit: "points", total: 100, step: 5 };
    const { suggestion } = build(shares, {
        suggestion: { value: { Prix: 60, délai: 40 }, reason: "D'après l'ordre." },
    });
    assert.deepEqual(suggestion.value, [
        { item: "Prix", share: 60 },
        { item: "Délai", share: 40 },
    ]);
    refused(shares, /add up to 90/, { suggestion: { value: [60, 30], reason: "x" } });
    refused({ type: "amount", unit: "mois", min: 1, max: 10, step: 1 }, /outside/, {
        suggestion: { value: 12, reason: "x" },
    });
    refused(shares, /suggestion\.reason/, { suggestion: { value: [60, 40], reason: " " } });
    refused({ type: "proposals", items: ["Une", "Deux"] }, /no suggestion/, {
        suggestion: { value: "x", reason: "x" },
    });
});

test("values take the app's shape whichever way the model writes them", () => {
    const choice = {
        type: "choice",
        options: [
            { value: "a", label: "Acheter" },
            { value: "b", label: "Louer" },
        ],
        multiple: true,
        other: true,
    };
    assert.deepEqual(valueFor(choice, ["acheter", "Emprunter"]), {
        picked: ["a", "other"],
        other: "Emprunter",
    });
    assert.deepEqual(valueFor(choice, { value: "Louer" }), { picked: ["b"], other: "" });
    assert.throws(() => valueFor({ ...choice, multiple: false }, ["Acheter", "Louer"]), /Only one/);
    assert.throws(() => valueFor({ ...choice, other: false }, "Voler"), /isn't one of/);
    assert.deepEqual(valueFor({ type: "amount", range: true }, ["8 400", 7200]), [7200, 8400]);
    const timeline = { type: "timeline", milestones: ["Signature", "Livraison"] };
    assert.deepEqual(valueFor(timeline, { Livraison: "2027-09", signature: "2027-03" }), [
        "2027-03",
        "2027-09",
    ]);
    assert.throws(() => valueFor(timeline, ["2027-09", "2027-03"]), /order/);
    assert.throws(() => valueFor({ type: "ranking", items: ["A", "B"] }, ["A"]), /all of these/);
    assert.deepEqual(valueFor({ type: "tradeoff", axes: [{ id: "axis-1" }, { id: "axis-2" }] }, [null, -2]), {
        "axis-2": -2,
    });
    assert.deepEqual(valueFor({ type: "quantities" }, { Bennes: 8 }), [{ name: "Bennes", count: 8 }]);
    assert.deepEqual(
        valueFor(
            { type: "matrix", rows: ["Pneus"], columns: ["Client", "Fournisseur"] },
            { pneus: "client" },
        ),
        {
            Pneus: ["Client"],
        },
    );
    const proposals = {
        type: "proposals",
        items: [
            { id: "p1", text: "A" },
            { id: "p2", text: "B" },
        ],
    };
    assert.deepEqual(valueFor(proposals, [{ id: "p2", verdict: "change", text: "C" }]), [
        { id: "p1", verdict: "keep", text: "A" },
        { id: "p2", verdict: "change", text: "C" },
    ]);
});

test("a value reads as the app writes it", () => {
    const words = (input, value, locale = "fr") =>
        wordsFor(input, value, locale).replace(/[\u202f\u00a0]/g, " ");
    assert.equal(words({ type: "amount", unit: "millions DZD" }, [7200, 8400]), "7 200 à 8 400 millions DZD");
    assert.equal(words({ type: "timeline", milestones: ["Signed"] }, ["2027-03"], "en"), "Signed Mar 2027");
    assert.equal(
        words({ type: "tradeoff", axes: [{ id: "a", from: "Simple", to: "Récent" }] }, { a: -2 }),
        "Simple",
    );
    assert.equal(
        words({ type: "matrix", rows: ["Pneus", "Freins"], columns: ["Client"] }, { Pneus: ["Client"] }),
        "Client: Pneus",
    );
});
