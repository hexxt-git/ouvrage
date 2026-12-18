import { test } from "node:test";
import assert from "node:assert/strict";
import { entry, excerptOf, index, search, searchEntries } from "../dist/index.js";

/** What people and the agent ask, and the entry they should find. */
const ASKED = {
    fr: [
        ["faut-il un permis de construire pour un entrepôt", "building/building-permit"],
        ["quand demander le certificat de conformité", "building/certificate-of-conformity"],
        ["norme séisme bâtiment", "building/seismic-rules-rpa-2024"],
        ["étude géotechnique du terrain", "building/site-studies-and-neighbours"],
        ["le CTC doit-il contrôler le chantier", "building/technical-control-ctc"],
        ["déclarer un fichier clients à l'ANPDP", "digital/anpdp-declaration-authorisation"],
        ["héberger les données en Algérie", "digital/hosting-and-data-location"],
        ["cloud agréé ARPCE", "digital/cloud-provider-authorisation"],
        ["combien de temps garder les logs", "digital/cybercrime-and-logs"],
        ["fuite de données, qui prévenir", "digital/data-officer-register-breach"],
        ["envoyer des données à un prestataire en France", "digital/data-transfer-abroad"],
        ["campagne SMS promotionnels", "digital/direct-marketing-messages"],
        ["boutique en ligne obligations", "digital/e-commerce-rules"],
        ["valeur d'une signature électronique", "digital/electronic-signature"],
        ["paiement par carte CIB Edahabia", "digital/online-payment-integration"],
        ["à qui appartient le code source", "digital/software-intellectual-property"],
        ["réversibilité en fin de contrat", "digital/outsourcing-reversibility"],
        ["site accessible aux personnes handicapées", "digital/digital-accessibility"],
        ["interface en arabe de droite à gauche", "digital/interface-languages-rtl"],
        ["facture électronique obligatoire", "digital/e-invoicing-software"],
        ["nom de domaine .dz", "digital/dz-domain-names"],
        ["numéro NIF NIS d'un fournisseur", "business/commercial-register-identifiers"],
        ["différence entre SARL et SPA", "business/company-forms"],
        ["règle 51/49 actionnaire étranger", "business/foreign-ownership"],
        ["avantages de l'AAPI pour investir", "business/investment-law"],
        ["taux de TVA sur une prestation", "business/vat-in-contracts"],
        ["plan type d'un cahier des charges", "craft/cahier-des-charges-structure"],
        ["que mettre dans des termes de référence", "craft/terms-of-reference-structure"],
        ["temps de réponse et disponibilité du système", "craft/non-functional-requirements"],
        ["éviter les mots flous comme rapide ou adapté", "craft/ambiguous-words"],
        ["comment écrire une exigence testable", "craft/verifiable-requirements"],
        ["demande de changement après signature", "craft/change-control-and-versions"],
        ["réception provisoire et définitive des livrables", "craft/deliverables-and-acceptance"],
        ["clauses qui se contredisent", "craft/contradictions-and-loopholes"],
        ["montant de la caution de soumission", "procurement/guarantees-and-bonds"],
        ["à partir de quel montant faut-il un appel d'offres", "procurement/thresholds"],
        ["notation technique et financière des offres", "procurement/award-criteria-and-scoring"],
        ["recours contre une attribution provisoire", "procurement/bidder-appeals"],
        ["pénalités de retard marché public", "procurement/deadlines-and-penalties"],
        ["révision des prix", "procurement/price-and-revision"],
        ["pièces à fournir par le soumissionnaire", "procurement/bid-file-contents"],
        ["publication au BOMOP", "procurement/tender-notice-and-publication"],
        ["part maximale de sous-traitance", "procurement/subcontracting-and-consortia"],
        ["signer un avenant", "procurement/amendments"],
        ["une société privée doit-elle suivre le code des marchés", "procurement/private-company-tenders"],
        ["extincteurs et issues de secours", "building/fire-safety-public-buildings"],
        ["assurance décennale", "building/ten-year-liability-insurance"],
        ["qui est le maître d'ouvrage", "building/construction-roles"],
        ["forer un puits", "building/water-and-discharges"],
        ["virement à un fournisseur étranger", "business/paying-foreign-suppliers"],
        ["cotisations CNAS des salariés", "business/social-security"],
        ["jours fériés", "business/working-time-holidays"],
    ],
    en: [
        ["do we need a building permit for a warehouse", "building/building-permit"],
        ["earthquake standard for buildings", "building/seismic-rules-rpa-2024"],
        ["soil survey before construction", "building/site-studies-and-neighbours"],
        ["declare a customer database to the ANPDP", "digital/anpdp-declaration-authorisation"],
        ["hosting data in Algeria", "digital/hosting-and-data-location"],
        ["is our cloud provider authorised", "digital/cloud-provider-authorisation"],
        ["how long to keep logs", "digital/cybercrime-and-logs"],
        ["who to notify after a data breach", "digital/data-officer-register-breach"],
        ["sending personal data to a processor in France", "digital/data-transfer-abroad"],
        ["marketing text messages consent", "digital/direct-marketing-messages"],
        ["online shop obligations", "digital/e-commerce-rules"],
        ["is an electronic signature valid", "digital/electronic-signature"],
        ["CIB card payments on a website", "digital/online-payment-integration"],
        ["who owns the source code", "digital/software-intellectual-property"],
        ["right to left Arabic interface", "digital/interface-languages-rtl"],
        ["website for disabled people", "digital/digital-accessibility"],
        ["supplier tax identification number", "business/commercial-register-identifiers"],
        ["limited company SARL or SPA", "business/company-forms"],
        ["foreign shareholder limit", "business/foreign-ownership"],
        ["VAT rate on services", "business/vat-in-contracts"],
        ["what goes in a PRD", "craft/prd-structure"],
        ["system performance and security requirements", "craft/non-functional-requirements"],
        ["uptime and response time commitments", "craft/service-levels"],
        ["vague wording to avoid", "craft/ambiguous-words"],
        ["testable requirement", "craft/verifiable-requirements"],
        ["change request after signature", "craft/change-control-and-versions"],
        ["requirements that contradict each other", "craft/contradictions-and-loopholes"],
        ["bid bond amount", "procurement/guarantees-and-bonds"],
        ["when is a call for tenders required", "procurement/award-procedures"],
        ["how are bids scored", "procurement/award-criteria-and-scoring"],
        ["late delivery penalties in a public contract", "procurement/deadlines-and-penalties"],
        ["price revision formula", "procurement/price-and-revision"],
        ["can the contractor subcontract", "procurement/subcontracting-and-consortia"],
        ["ending a contract early", "procurement/termination-and-disputes"],
        ["fire exits in a public building", "building/fire-safety-public-buildings"],
        ["import used trucks", "building/machinery-and-vehicle-purchase"],
        ["construction waste disposal", "building/waste-management"],
        ["tax on foreign consultants", "business/foreign-services-withholding"],
        ["public holidays", "business/working-time-holidays"],
    ],
};
const FIRST = 3;

test("the right entry is among the first three for nearly every question", () => {
    const missed = [];
    let asked = 0;
    for (const [locale, questions] of Object.entries(ASKED))
        for (const [query, id] of questions.filter(([, id]) => entry(locale, id))) {
            asked++;
            const found = searchEntries(locale, query, 8, { perText: 1 }).map(({ of }) => of.entry.id);
            const rank = found.indexOf(id);
            if (rank < 0 || rank >= FIRST)
                missed.push(
                    `${locale} "${query}": ${id} is ${rank + 1 || "missing"}, after ${found.slice(0, 3)}`,
                );
        }
    assert.ok(missed.length <= asked * 0.05, `${missed.length} of ${asked}\n${missed.join("\n")}`);
});

test("forms of a word find each other", () => {
    const texts = [
        "Héberger les données.",
        "Les pénalités de retard.",
        "The tendering stage.",
        "Trois journaux locaux.",
        "Two warranties.",
        "Aucun rapport.",
    ].map((markdown, at) => ({ href: String(at), title: "", markdown }));
    const indexed = index(texts);
    for (const [query, href] of [
        ["hébergement", "0"],
        ["hebergé", "0"],
        ["pénalité", "1"],
        ["tenders", "2"],
        ["journal local", "3"],
        ["warranty", "4"],
        ["late penalties", "1"],
    ])
        assert.equal(search(indexed, query)[0]?.of.href, href, query);
});

test("a word still being typed finds what it begins", () => {
    const texts = [{ href: "a", title: "Garanties", markdown: "Caution de soumission." }];
    const found = (query, typing) => search(index(texts), query, { typing }).length;
    assert.equal(found("garanties soum", true), 1);
    assert.equal(found("soum", true), 1);
    assert.equal(found("soum", false), 0);
    assert.equal(found("soum ", true), 0);
});

test("an excerpt shows the words asked for, without Markdown", () => {
    const text = `${"Nothing here. ".repeat(40)}\n\n| A | B |\n| --- | --- |\n\n- The **bond** is [returned](https://example.com) within days. ${"More. ".repeat(60)}`;
    const excerpt = excerptOf(text, "bonds");
    assert.match(excerpt, /^….*The bond is returned within days\. .*…$/);
    assert.ok(excerpt.length < 230);
    assert.equal(excerptOf("**Short** one", "x"), "Short one");
});

test("a large library is indexed and searched quickly", (t) => {
    const words = Array.from({ length: 4000 }, (_, at) => `mot${at.toString(36)}abc`);
    const text = (seed, length) =>
        Array.from({ length }, (_, at) => words[(seed * 7919 + at * at * 31) % words.length])
            .join(" ")
            .replace(/((?:\S+ ){150})/g, "$1\n\n## Titre\n\n");
    const texts = Array.from({ length: 250 }, (_, at) => ({
        href: String(at),
        title: words[at],
        markdown: text(at, at < 50 ? 20_000 : 600),
    }));
    const start = performance.now();
    const indexed = index(texts);
    const made = performance.now();
    for (let at = 0; at < 20; at++) search(indexed, `${words[at]} ${words[at * 3]} mot1`, { typing: true });
    const each = (performance.now() - made) / 20;
    t.diagnostic(`indexed in ${Math.round(made - start)} ms, searched in ${each.toFixed(1)} ms`);
    // Generous: the machine may be busy.
    assert.ok(made - start < 5000 && each < 200);
});
