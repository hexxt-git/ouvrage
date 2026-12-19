import { test } from "node:test";
import assert from "node:assert/strict";
import {
    AUDIT_FIELDS,
    AUDIT_RULE_IDS,
    AUDIT_RULES,
    auditNumber,
    auditReport,
    deriveFacts,
    proposedFacts,
} from "../dist/index.js";

const at = (value, quote = String(value), section = "Article 1", lot = null) => ({
    value,
    quote,
    section,
    lot,
});

/** A cahier des charges that says everything the rules ask for, within every limit. */
const sound = () => ({
    subject: [at("Acquisition de 40 ordinateurs")],
    buyerName: [at("Université d'Oran")],
    legalReferences: [at("loi n° 23-12"), at("décret présidentiel n° 15-247")],
    awardCriteria: [at("Offre financière : 60 points")],
    priceStated: [at("ferme et non révisable")],
    paymentTerms: [at("paiement sur facture après réception")],
    paymentDays: [at(30)],
    advancePercent: [at(10)],
    performanceBondPercent: [at(5)],
    executionPeriod: [at(90)],
    latePenalties: [at("1/1000 par jour de retard")],
    penaltyCap: [at(10)],
    acceptance: [at("réception provisoire puis définitive")],
    termination: [at("résiliation après mise en demeure")],
    disputes: [at("tribunal administratif d'Oran")],
    warrantyMonths: [at(24)],
});
const facts = {
    buyer: "administration",
    nature: "supplies",
    amount: 20_000_000,
    procedure: "open",
    durationMonths: 6,
    priceType: "firm",
    personalData: false,
    hostingAbroad: false,
    customSoftware: false,
    hardware: true,
};
const rules = (report) => report.findings.map(({ rule }) => rule);

test("a sound document with every fact known has no finding and nothing to confirm", () => {
    const report = auditReport(facts, sound());
    assert.deepEqual(report.findings, []);
    assert.deepEqual(report.toConfirm, []);
    assert.deepEqual(report.counts, { error: 0, warning: 0, info: 0 });
    assert.ok(
        report.passed.some(({ rule, places }) => rule === "LEG-007" && places[0].quote.includes("1/1000")),
    );
});

test("what is missing is an error under its rule, and a blank to fill in is told apart", () => {
    const found = sound();
    delete found.latePenalties;
    found.acceptance = [at(null, "Réception : ………")];
    const report = auditReport(facts, found);
    const penalties = report.findings.find(({ rule }) => rule === "LEG-007");
    assert.equal(penalties.severity, "error");
    assert.deepEqual(penalties.reasons, [{ type: "missing", field: "latePenalties" }]);
    const acceptance = report.findings.find(({ rule }) => rule === "LEG-012");
    assert.deepEqual(acceptance.reasons, [{ type: "blank", field: "acceptance" }]);
    assert.deepEqual(acceptance.places, [{ quote: "Réception : ………", section: "Article 1" }]);
});

test("limits: above a maximum or below a minimum, with the place it is written", () => {
    const found = sound();
    found.advancePercent = [at("20 %", "une avance de 20 %")];
    found.performanceBondPercent = [at(3)];
    found.paymentDays = [at("45 jours")];
    const report = auditReport(facts, found);
    assert.deepEqual(report.findings.find(({ rule }) => rule === "LEG-011").reasons, [
        { type: "above", field: "advancePercent", value: 20, limit: 15 },
    ]);
    assert.deepEqual(report.findings.find(({ rule }) => rule === "LEG-016").reasons, [
        { type: "below", field: "performanceBondPercent", value: 3, limit: 5 },
    ]);
    assert.equal(report.findings.find(({ rule }) => rule === "LEG-028").places[0].quote, "45 jours");
});

test("two values for one thing contradict each other, but not across lots or written alike", () => {
    const found = sound();
    found.executionPeriod = [at(90, "90 jours", "Article 5"), at("120", "4 mois", "Article 12")];
    found.warrantyMonths = [at(24, "24 mois", "Lot 1", "1"), at(12, "12 mois", "Lot 2", "2")];
    found.subject = [at("Acquisition de 40 ordinateurs"), at("ACQUISITION de 40 ordinateurs.")];
    const report = auditReport(facts, found);
    const differs = report.findings.find(({ rule }) => rule === "REQ-006");
    assert.deepEqual(differs.reasons, [
        { type: "differs", field: "executionPeriod", values: ["90", "120"], lot: null },
    ]);
    assert.equal(differs.places.length, 2);
    assert.ok(!rules(report).includes("LEG-025"));
});

test("a different buyer named in two places is an identity finding, not a generic contradiction", () => {
    const found = sound();
    found.buyerName = [at("Université d'Oran"), at("Université de Mostaganem")];
    assert.ok(rules(auditReport(facts, found)).includes("LEG-025"));
});

test("legal references: a required text not cited, or a repealed one cited", () => {
    const found = sound();
    found.legalReferences = [at("décret présidentiel n° 10-236")];
    const reasons = auditReport(facts, found).findings.find(({ rule }) => rule === "LEG-024").reasons;
    assert.deepEqual(
        reasons.map(({ type }) => type),
        ["lacks", "repealed"],
    );
    assert.deepEqual(reasons[1].found, ["10-236"]);
});

test("a brand named in a requirement is an error, unless it allows an equivalent or says it is for compatibility", () => {
    const found = sound();
    found.brandNamed = [
        at("Cisco Catalyst 9200", "Commutateur de marque Cisco Catalyst 9200, 24 ports.", "Article 4"),
        at("HP ProBook", "Ordinateur portable HP ProBook ou équivalent.", "Article 4"),
        at(
            "Microsoft Windows Server",
            "Microsoft Windows Server, pour la compatibilité avec le parc existant.",
            "Article 6",
        ),
        at("Fortinet", "Pare-feu Fortinet OU EQUIVALENT", "Article 6"),
    ];
    const finding = auditReport(facts, found).findings.find(({ rule }) => rule === "LEG-001");
    assert.equal(finding.severity, "error");
    assert.deepEqual(finding.reasons, [
        { type: "named", field: "brandNamed", found: ["Cisco Catalyst 9200"] },
    ]);
    assert.deepEqual(finding.places, [
        { quote: "Commutateur de marque Cisco Catalyst 9200, 24 ports.", section: "Article 4" },
    ]);
    assert.equal(
        auditReport({ ...facts, buyer: "private" }, found).findings.find(({ rule }) => rule === "LEG-001")
            .severity,
        "warning",
    );
    // No brand at all: the rule holds.
    assert.ok(auditReport(facts, sound()).passed.some(({ rule }) => rule === "LEG-001"));
});

test("a consultation above the threshold breaks the procedure rule; services have a lower threshold", () => {
    assert.ok(
        !rules(auditReport({ ...facts, procedure: "consultation", amount: 8_000_000 }, sound())).includes(
            "LEG-022",
        ),
    );
    const services = auditReport(
        { ...facts, nature: "services", procedure: "consultation", amount: 8_000_000 },
        sound(),
    );
    assert.deepEqual(services.findings.find(({ rule }) => rule === "LEG-022").reasons, [
        { type: "procedure", amount: 8_000_000, threshold: 6_000_000 },
    ]);
});

test("a revisable price needs a formula, and is refused under the threshold or under three months", () => {
    const found = sound();
    const revisable = { ...facts, priceType: "revisable", amount: 5_000_000 };
    const report = auditReport(revisable, found);
    assert.deepEqual(report.findings.find(({ rule }) => rule === "LEG-005").reasons, [
        { type: "missing", field: "revisionFormula" },
    ]);
    assert.deepEqual(report.findings.find(({ rule }) => rule === "LEG-006").reasons, [
        { type: "revision", aboveThreshold: false, durationMonths: 6 },
    ]);
    found.revisionFormula = [at("P = P0 (0,15 + 0,85 I/I0)")];
    assert.ok(!rules(auditReport({ ...revisable, amount: 50_000_000 }, found)).includes("LEG-006"));
});

test("an unknown fact puts its rules to confirm rather than leaving them out", () => {
    const report = auditReport({ ...facts, personalData: null, procedure: undefined }, sound());
    const confirm = Object.fromEntries(report.toConfirm.map(({ rule, needs }) => [rule, needs]));
    assert.deepEqual(confirm["DAT-001"], ["personalData"]);
    assert.deepEqual(confirm["LEG-002"], ["procedure"]);
    assert.ok(!rules(report).includes("DAT-001"));
    assert.ok(!report.passed.some(({ rule }) => rule === "DAT-001"));
});

test("rules that follow from the facts only apply when they say so", () => {
    const found = sound();
    const withData = auditReport(
        { ...facts, personalData: true, hostingAbroad: true, customSoftware: true },
        found,
    );
    assert.ok(["DAT-001", "DAT-002", "IT-001"].every((rule) => rules(withData).includes(rule)));
    const without = auditReport({ ...facts, hardware: false }, { ...found, warrantyMonths: [] });
    assert.ok(!rules(without).includes("IT-009"));
});

test("a buyer outside the law gets the milder severity", () => {
    const found = sound();
    delete found.latePenalties;
    const finding = (buyer) =>
        auditReport({ ...facts, buyer }, found).findings.find(({ rule }) => rule === "LEG-007").severity;
    assert.equal(finding("administration"), "error");
    assert.equal(finding("publicCompany"), "error");
    assert.equal(finding("private"), "warning");
});

test("errors come first, then warnings, then the order of the rules", () => {
    const found = sound();
    delete found.disputes;
    found.advancePercent = [at(20)];
    delete found.awardCriteria;
    const report = auditReport(facts, found);
    assert.deepEqual(rules(report), ["LEG-002", "LEG-014", "LEG-011"]);
    assert.deepEqual(report.counts, { error: 2, warning: 1, info: 0 });
});

test("the catalogue holds together: every field's rule exists, ids are unique, only the law gives an error", () => {
    const ids = AUDIT_RULES.map(({ id }) => id);
    assert.deepEqual([...ids].sort(), [...AUDIT_RULE_IDS].sort());
    assert.equal(new Set(AUDIT_FIELDS.map(({ id }) => id)).size, AUDIT_FIELDS.length);
    for (const field of AUDIT_FIELDS) assert.ok(ids.includes(field.rule), field.id);
    for (const rule of AUDIT_RULES) {
        assert.ok(rule.sources.length, rule.id);
        if (rule.severity === "error") assert.equal(rule.evidence, "law", rule.id);
        // A rule that can't be broken is dead weight.
        assert.ok(
            rule.compute || AUDIT_FIELDS.some((field) => field.rule === rule.id) || rule.id === "REQ-006",
            rule.id,
        );
    }
});

test("numbers as documents write them", () => {
    assert.equal(auditNumber("8 000 000 DA"), 8_000_000);
    assert.equal(auditNumber("8.000.000"), 8_000_000);
    assert.equal(auditNumber("1.500,50 DA"), 1500.5);
    assert.equal(auditNumber("1,5 %"), 1.5);
    assert.equal(auditNumber("30 jours"), 30);
    assert.equal(auditNumber("15\u202f%"), 15);
    assert.equal(auditNumber("néant"), null);
    assert.equal(auditNumber(null), null);
});

test("proposals become facts, leaving out values a fact can't have; derived facts follow", () => {
    const made = proposedFacts({
        buyer: { value: "administration", quote: "L'Université" },
        amount: { value: 7_000_000, quote: null },
        nature: { value: "furniture", quote: null },
        personalData: { value: true, quote: null },
    });
    assert.deepEqual(made, { buyer: "administration", amount: 7_000_000, personalData: true });
    const derived = deriveFacts({ ...made, nature: "services" });
    assert.equal(derived.threshold, 6_000_000);
    assert.equal(derived.aboveThreshold, true);
    assert.equal(derived.subjectToLaw, true);
    assert.equal(deriveFacts({}).aboveThreshold, null);
});
