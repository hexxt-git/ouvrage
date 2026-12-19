import assert from "node:assert/strict";
import { test } from "node:test";
import { figuresIn, unfounded } from "../dist/figures.js";
import { agentModel, DEFAULT_AGENT_MODEL } from "../dist/index.js";
import { Citations } from "../dist/tags.js";
import { background, interview, playing, shelf } from "./helpers.mjs";

const KNOWN = "[#Cautions](knowledge:ouvrage/procurement%2Fguarantees)";

test("only known addresses stay tags, whatever the encoding and the label", () => {
    const citations = new Citations();
    citations.add("knowledge:ouvrage/procurement%2Fguarantees", "Cautions");
    citations.add("person:lina%40example.com", "Lina Exemple");
    citations.allow("Voir [le plan](https://example.com/plan).");
    assert.equal(
        citations.settle(
            "Voir [la règle](knowledge:ouvrage/procurement/guarantees) et [@Lina](person:lina@example.com).",
        ),
        `Voir ${KNOWN} et [@Lina Exemple](person:lina%40example.com).`,
    );
    assert.equal(
        citations.settle(
            "[#Loi](knowledge:ouvrage/laws%2Fother), [@X](person:x%40example.com), [le plan](https://example.com/plan), [ici](https://evil.example)",
        ),
        "Loi, X, [le plan](https://example.com/plan), ici",
    );
    assert.equal(
        citations.settle("Selon knowledge:ouvrage/procurement%2Fguarantees, oui."),
        `Selon ${KNOWN}, oui.`,
    );
});

test("streamed text holds a tag back until it is whole", () => {
    const citations = new Citations();
    citations.add("knowledge:ouvrage/procurement%2Fguarantees", "Cautions");
    const text =
        "Lire [la règle des cautions](knowledge:ouvrage/procurement/guarantees) [puis] [#un faux](2. La section) fin [";
    for (const size of [1, 3, 10, 200]) {
        const pieces = [];
        const stream = citations.stream((piece) => pieces.push(piece));
        for (let at = 0; at < text.length; at += size) stream.push(text.slice(at, at + size));
        stream.end();
        assert.equal(pieces.join(""), `Lire ${KNOWN} [puis] un faux fin [`);
        assert.ok(pieces.every((piece) => !piece.includes("](") || piece.includes(KNOWN)));
    }
});

test("figures nobody gave are found; sums, labels and cited rules are not", () => {
    assert.deepEqual(
        figuresIn("EX-12. Annexe 4 : 1 500 à 1,800 camions, trente jours, 0,5 %, un camion neuf"),
        [1500, 1800, 0.5, 30],
    );
    const found = (text) =>
        unfounded(text, new Set([40, 20]), new Set([5])).flatMap(({ figures }) => figures);
    assert.deepEqual(found("40 et 20 font 60."), []);
    assert.deepEqual(found("Sous 48 heures."), [48]);
    assert.deepEqual(found("Une caution de 5 %."), [5]);
    assert.deepEqual(found(`Une caution de 5 % ${KNOWN}.`), []);
});

const writing = (more) => ({
    ...interview(),
    title: "Camions",
    kind: "cdc",
    previous: null,
    images: shelf(),
    ...more,
});

test("sections are cut from the text as it comes, with their open questions and tags", async () => {
    const { agent, heard } = playing(
        `Voici le document.\n## 1. Objet {#purpose}\nFournir 60 camions.\n\n**À préciser :** le lieu.\n\n## Garanties\nSelon [x](knowledge:ouvrage/procurement/guarantees) et [y](knowledge:ouvrage/a%2Fb).\n### Détail\nFin.`,
    );
    const seen = [];
    const sections = await agent.write(writing(), { onSection: ({ id }) => seen.push(id) });
    assert.deepEqual(sections, [
        { id: "purpose", heading: "Objet", markdown: "Fournir 60 camions.\n\n> **À préciser :** le lieu." },
        { id: "garanties", heading: "Garanties", markdown: `Selon ${KNOWN} et y.\n### Détail\nFin.` },
    ]);
    assert.deepEqual(seen, ["purpose", "garanties"]);
    assert.match(heard.prompts[0], /cahier des charges titled "Camions", in French/);
    assert.match(heard.runs[0].systemPrompt, /Never invent a fact/);
});

test("a section that stays is the one of before, word for word", async () => {
    const previous = [
        { id: "purpose", heading: "Objet", markdown: "Le  texte\texact,  avec ses espaces." },
        { id: "dates", heading: "Délais", markdown: "Ancien." },
    ];
    const { agent, heard } = playing("## Objet {#purpose}\n[same]\n\n## Délais {#dates}\nNouveau.");
    const sections = await agent.write(writing({ previous }));
    assert.equal(sections[0], previous[0]);
    assert.equal(sections[1].markdown, "Nouveau.");
    assert.match(heard.prompts[0], /## Objet \{#purpose\}/);
});

test("a draft cut off by a failure is written again, and one that was whole is kept", async () => {
    const whole = "## Objet {#purpose}\n60 camions.\n\n## Délais {#dates}\nEn mars.";
    const cut = playing({ fails: "## Autre {#other}\nPerdu.\n\n## Dél" }, whole);
    assert.deepEqual(
        (await cut.agent.write(writing())).map(({ id }) => id),
        ["purpose", "dates"],
    );
    assert.deepEqual(
        cut.heard.runs.map(({ waiting }) => Boolean(waiting)),
        [false, true],
    );
    const late = playing("## Pénalités {#late}\nPlafond de 12 %.", { fails: "## Pén" });
    assert.equal((await late.agent.write(writing())).length, 1);
    await assert.rejects(playing({ fails: "x" }, { fails: "x" }).agent.write(writing()), /went away/);
});

test("an invented figure is sent back once, and only its section is written again", async () => {
    const { agent, heard } = playing(
        "## Objet {#purpose}\n60 camions.\n\n## Pénalités {#late}\nPlafond de 12 %.",
        "## Pénalités {#late}\n> **À préciser :** le plafond, pas 13 %.",
    );
    const sections = await agent.write(writing());
    assert.match(heard.prompts[1], /- 12 in "Pénalités" \{#late\}/);
    assert.deepEqual(
        sections.map(({ id }) => id),
        ["purpose", "late"],
    );
    assert.match(sections[1].markdown, /À préciser/);
});

const request = (caption, description) =>
    `\`\`\`image\nkind: scene\nshape: wide\ncaption: ${caption}\n\n${description}\n\`\`\``;

test("a draft is shown at once, then again with its images", async () => {
    const kept = {};
    const { agent, heard } = playing(
        `## Objet {#purpose}\nAvant.\n\n${request("Le dépôt", "A depot with 45 trucks")}\n\nAprès.\n\n## Suite {#next}\n${request("Rien", "impossible")}\n\nFin.\n\n![Inventée](/api/images/org/none.png)`,
    );
    const seen = [];
    const sections = await agent.write(writing({ images: shelf(kept) }), {
        onSection: ({ id, markdown }) => seen.push([id, markdown]),
    });
    const [address] = Object.keys(kept);
    assert.match(seen[0][1], /^Avant\.\n\n!\[Le dépôt\]\(pending:\d+\)\n\nAprès\.$/);
    assert.equal(
        sections[0].markdown,
        `Avant.\n\n![Le dépôt (illustration générée par IA, non contractuelle)](${address})\n\nAprès.`,
    );
    assert.equal(
        sections[1].markdown,
        "Fin.",
        "what can't be drawn is left out, and so is a made up address",
    );
    assert.deepEqual(seen.at(-1)[1].includes("pending:"), false);
    assert.equal(heard.drawn[0].extension, "jpg");
    assert.equal(heard.prompts.length, 1, "what an image shows isn't a figure of the document");
});

test("an image the draft already has stays when its section is written again", async () => {
    const line = "![Le dépôt](/api/images/org/0.jpg)";
    const previous = [{ id: "purpose", heading: "Objet", markdown: `Ancien.\n\n${line}` }];
    const { agent, heard } = playing(`## Objet {#purpose}\nNouveau.\n\n${line}`);
    const [section] = await agent.write(writing({ previous }));
    assert.equal(section.markdown, `Nouveau.\n\n${line}`);
    assert.equal(heard.drawn.length, 0);
});

const MARKDOWN = `# Achat

## 1. Objet

Le fournisseur livre **60 camions** à Blida, sous 4\u00a0mois.

## 2. Calendrier

- Livraison en 6 mois

| Lot | Nombre |
| --- | --- |
| Bennes | 14 |`;
const OTHER = { id: "doc-2", title: "Budget", kind: "brd", markdown: "## 3. Dates\n\nLivraison en 8 mois." };
const reviewing = (more = {}) => ({
    ...background(),
    document: { title: "Achat", kind: "cdc", markdown: MARKDOWN },
    others: [OTHER],
    issues: [],
    ...more,
});
const finding = (more = {}) => ({
    category: "contradiction",
    section: "1. Objet",
    quote: "sous 4 mois",
    summary: "4 mois ici, 6 au calendrier",
    explanation: "Le calendrier dit 6 mois.",
    against: null,
    ...more,
});
const report = (...findings) => ({
    tool: "report_issues",
    given: { findings, message: "Les délais se contredisent." },
});

test("findings quote the document as it is written, and say where", async () => {
    const { agent } = playing(
        report(
            finding(),
            finding({
                section: "Objet",
                quote: "- Livraison en 6 mois",
                against: { document: "doc-2", section: "Dates", quote: "Livraison en 8 mois" },
            }),
            finding({
                category: "missing",
                section: "2. Calendrier",
                quote: null,
                summary: "Pas de garantie",
            }),
        ),
    );
    const { found, note } = await agent.review(reviewing());
    const [first, second, third] = found;
    assert.equal(note, "Les délais se contredisent.");
    assert.equal(first.quote, "sous 4\u00a0mois");
    assert.equal(second.section, "2. Calendrier");
    assert.deepEqual(second.against, {
        document: { id: "doc-2", title: "Budget", kind: "brd" },
        section: "3. Dates",
        quote: "Livraison en 8 mois",
    });
    assert.deepEqual([third.quote, third.section], [null, "2. Calendrier"]);
});

test("a finding that can't be placed is sent back while the others are kept", async () => {
    const { agent, heard } = playing(
        report(finding(), finding({ quote: "sous 9 mois", summary: "Inventé" })),
        report(finding({ category: "style", quote: "à Blida" })),
        report(
            finding({
                quote: "60 camions",
                against: { document: "doc-9", section: "x", quote: "y" },
            }),
        ),
    );
    const { found } = await agent.review(reviewing());
    assert.equal(found.length, 1);
    assert.match(heard.answers[0], /Inventé": "sous 9 mois" isn't in the document word for word/);
    assert.match(heard.answers[1], /"style" isn't one of/);
});

test("what people dismissed doesn't come back, nor the same passage twice", async () => {
    const issues = [
        {
            id: "i1",
            dismissed: true,
            category: "contradiction",
            section: "1. Objet",
            quote: "Le fournisseur livre 60 camions à Blida, sous 4\u00a0mois.",
            summary: "x",
        },
    ];
    const { agent, heard } = playing(report(finding()));
    assert.deepEqual((await agent.review(reviewing({ issues }))).found, []);
    assert.match(heard.prompts[0], /Dismissed by people/);
    const { found } = await playing(report(finding(), finding())).agent.review(reviewing());
    assert.equal(found.length, 1);
});

test("while people write, it finds no fault with its own words that they accepted, but a contradiction", async () => {
    const accepted = ["Le fournisseur livre **60 camions** à Blida, sous 4 mois."];
    const issues = [{ ...finding(), id: "i1", dismissed: false, quote: "ailleurs", summary: "x" }];
    const review = async (more, category = "ambiguity") =>
        (await playing(report(finding({ category }))).agent.review(reviewing({ accepted, issues, ...more })))
            .found.length;
    assert.equal(await review({ quick: true }), 0);
    assert.equal(await review({ quick: true }, "contradiction"), 1);
    assert.equal(await review({ quick: false }), 1, "a whole reading may");
});

const assisting = (more = {}) => ({
    ...background(),
    title: "Achat",
    kind: "cdc",
    markdown: MARKDOWN,
    history: [],
    request: "Passe à 5 mois",
    quote: null,
    section: null,
    locked: false,
    images: shelf(),
    ...more,
});

test("the assistant's reply and its edits are told apart", async () => {
    const shown = [];
    const { agent, heard } = playing(
        { tool: "propose_edit", given: { section: "Objet", before: "sous 4 mois", after: "sous 5 mois" } },
        `C'est fait, voir [x](knowledge:ouvrage/procurement/guarantees) et [y](person:z).`,
    );
    const { text, edits } = await agent.assist(assisting(), {
        onText: (piece) => shown.push(piece),
    });
    assert.equal(text, `C'est fait, voir ${KNOWN} et y.`);
    assert.equal(shown.join("").trim(), text);
    assert.deepEqual(edits, [{ section: "1. Objet", before: "sous 4\u00a0mois", after: "sous 5 mois" }]);
    assert.match(heard.prompts[0], /Lina Exemple: person:lina%40example\.com/);
});

test("the assistant draws an image, and another in the place of one", async () => {
    const kept = { "/api/images/org/old.png": { bytes: new Uint8Array([9]), mime: "image/png" } };
    const markdown = `${MARKDOWN}\n\n![Le circuit](/api/images/org/old.png "width 320")`;
    const image = (more) => ({
        tool: "propose_image",
        given: {
            section: "Calendrier",
            kind: "drawing",
            shape: "wide",
            caption: "Le circuit",
            description: "Two boxes",
            ...more,
        },
    });
    let waits = 0;
    const costs = [];
    const { agent, heard } = playing(
        image(),
        image({ replaces: "/api/images/org/old.png" }),
        image({ replaces: "/api/images/org/other.png" }),
        image({ description: "impossible" }),
        "Voilà.",
    );
    const { edits } = await agent.assist(assisting({ markdown, images: shelf(kept) }), {
        onDraw: () => waits++,
        onUsage: ({ costUsd }) => costs.push(costUsd),
    });
    const [, first, second] = Object.keys(kept);
    const made = (address) => `![Le circuit (illustration générée par IA, non contractuelle)](${address})`;
    assert.deepEqual(edits, [
        { section: "2. Calendrier", before: "", after: made(first) },
        { section: "2. Calendrier", before: "", after: made(second), image: "/api/images/org/old.png" },
    ]);
    assert.deepEqual([...heard.drawn[1].from.bytes], [9]);
    assert.match(heard.refusals[0], /No image of the document has this address/);
    assert.match(heard.refusals[1], /no image came back/, "the model hears of it and can say so");
    assert.equal(waits, 3);
    assert.deepEqual(costs, [0.01, 0.01, 0.01]);
});

test("an edit is told of at once, and a passage picked by hand is changed without thinking", async () => {
    const order = [];
    const { agent, heard } = playing(
        { tool: "propose_edit", given: { section: "Objet", before: "sous 4 mois", after: "sous 5 mois" } },
        "Fait.",
    );
    const { edits } = await agent.assist(
        assisting({ quote: "sous 4 mois", details: ["Contractor: Atlas"] }),
        {
            onEdit: (edit) => order.push(edit),
            onText: () => order.push("text"),
        },
    );
    assert.equal(order[0], edits[0]);
    assert.equal(order.filter((item) => item !== "text").length, 1);
    assert.equal(heard.runs[0].thinking, "off");
    assert.match(heard.prompts[0], /<details>\nContractor: Atlas\n<\/details>/);
});

test("files given with a request are in the prompt, and can be cited", async () => {
    const { agent, heard } = playing("Voir [le plan](knowledge:company/abc).");
    const { text } = await agent.assist(
        assisting({
            files: [{ name: "Plan.pdf", markdown: "Douze quais.", href: "knowledge:company/abc" }],
            unread: ["vide.pdf"],
        }),
    );
    assert.match(heard.prompts[0], /<file name="Plan.pdf" address="knowledge:company\/abc">\nDouze quais\./);
    assert.match(heard.prompts[0], /couldn't be read, say so: vide\.pdf/);
    assert.equal(text, "Voir [#Plan.pdf](knowledge:company/abc).");
});

test("look-ups are told of as they start and end, the web's pages can be linked to", async () => {
    const steps = [];
    const { agent, heard } = playing(
        { tool: "search", given: { query: "caution" } },
        { tool: "web_search", given: { query: "seuil des marchés publics" } },
        "Voir [les seuils](https://example.com/seuils), pas [ici](https://example.com/autre).",
    );
    const { text } = await agent.assist(assisting(), { onStep: (step) => steps.push(step) });
    assert.deepEqual(heard.searched, ["seuil des marchés publics"]);
    assert.deepEqual(
        // The first is the look-up made before the model is called.
        steps
            .slice(2)
            .map(({ id, type, query, found }) => [id, type, query, found && found.map(({ title }) => title)]),
        [
            ["step-2", "search", "caution", null],
            ["step-2", "search", "caution", ["Cautions"]],
            ["step-3", "web", "seuil des marchés publics", null],
            ["step-3", "web", "seuil des marchés publics", ["Seuils"]],
        ],
    );
    assert.equal(text, "Voir [les seuils](https://example.com/seuils), pas ici.");
});

test("words that stand twice are refused, a list becomes a table only whole", async () => {
    const markdown =
        "# A\n\n## 1. Users {#users}\n\nWho:\n\n- **Patients.** They book\n- Doctors\n\n  and nurses\n\n| Who | Right |\n| --- | --- |\n| Doctors | Yes |\n| Nurses | Yes |\n";
    const blocks = (first, last, after) => ({
        tool: "replace_blocks",
        given: { section: "Users {#users}", first, last, after },
    });
    const table = "| Who |\n| --- |\n| Patients |";
    const { agent, heard } = playing(
        { tool: "propose_edit", given: { section: "1. Users {#users}", before: "Yes", after: "No" } },
        { tool: "propose_edit", given: { section: "1. Users {#users}", before: "They book", after: table } },
        blocks("Doctors", "and nurses", table),
        blocks("Patients", "and nurses", table),
        { tool: "propose_edit", given: { section: "1. Users {#users}", before: " {#users}", after: "" } },
        "Voilà.",
    );
    const { edits } = await agent.assist(assisting({ markdown }));
    assert.match(heard.refusals[0], /stands more than once/);
    assert.match(heard.refusals[1], /Use replace_blocks/);
    assert.match(heard.refusals[2], /from "Patients\. They book" to "and nurses"/);
    assert.deepEqual(edits[0], {
        section: "1. Users {#users}",
        before: "Patients. They book\nDoctors\nand nurses",
        after: table,
        blocks: true,
    });
    assert.deepEqual([edits[1].before, edits[1].after], ["{#users}", ""]);
});

test("a change says which issues it settles, not only which words it shares with them", async () => {
    const late = {
        ...WARRANTY,
        id: "i8",
        category: "ambiguity",
        section: "1. Objet",
        quote: "sous 4\u00a0mois",
    };
    const shown = { ...WARRANTY, explanation: "Rien ne couvre les pannes." };
    const propose = (before, after, settles) => ({
        tool: "propose_edit",
        given: { section: before ? "1. Objet" : "2. Calendrier", before, after, ...(settles && { settles }) },
    });
    const { agent, heard } = playing(
        propose("sous 4 mois", "sous 6 mois", []),
        propose("", "Garantie deux ans.", ["i99"]),
        propose("", "Garantie deux ans.", ["i7"]),
        { tool: "clear_issues", given: { settled: [{ id: "i7", by: "x" }] } },
        "Deux changements attendent.",
    );
    const { edits, issues } = await agent.assist(assisting({ issues: [shown, late] }));
    assert.deepEqual(
        edits.map(({ settles }) => settles),
        [undefined, ["i7"]],
    );
    assert.match(heard.refusals[0], /No open issue is called i99/);
    assert.match(heard.refusals[1], /i7 stays until the change/);
    assert.deepEqual(issues.cleared, []);
    assert.match(heard.prompts[0], /Why: Rien ne couvre les pannes\./);
});

test("a person's name put on a file's link stays, with the file after it", async () => {
    const { agent } = playing(
        "Signé par [Mme Amel Ferhat](knowledge:ouvrage/procurement/guarantees), voir [x](knowledge:ouvrage/procurement/guarantees).",
    );
    const { text } = await agent.assist(assisting());
    assert.equal(text, `Signé par Mme Amel Ferhat (${KNOWN}), voir ${KNOWN}.`);
});

const WARRANTY = {
    id: "i7",
    category: "missing",
    section: "2. Calendrier",
    quote: null,
    summary: "Pas de garantie",
    dismissed: false,
};

test("a text read before is read quickly where it changed, with the list and what was said at hand", async () => {
    const clear = (id, by) => ({ tool: "clear_issues", given: { settled: [{ id, by }] } });
    const { agent, heard } = playing(
        clear("nope", "deux ans"),
        clear("i7", "Le fournisseur livre"),
        clear("i7", "garantis deux ans"),
        report(finding()),
    );
    const changes = await agent.review(
        reviewing({
            changed: [
                {
                    heading: "1. Objet",
                    before: "Le fournisseur livre 60 camions.",
                    now: "Le fournisseur livre 60 camions, garantis deux ans.",
                },
            ],
            quick: true,
            issues: [WARRANTY],
            history: [{ from: "person", text: "Les 60 camions, c'est voulu" }],
        }),
    );
    assert.deepEqual([changes.found.length, changes.cleared], [1, ["i7"]]);
    assert.match(heard.refusals[0], /No open issue is called nope/);
    assert.match(heard.refusals[1], /i7 stays/, "words that were there before settle nothing new");
    assert.match(heard.prompts[0], /only this changed:\nUnder "1\. Objet", BEFORE/);
    assert.match(heard.prompts[0], /- i7: missing in "2\. Calendrier": Pas de garantie/);
    assert.match(heard.prompts[0], /c'est voulu/);
    assert.equal(heard.runs[0].thinking, "off");
    const whole = playing(report());
    await whole.agent.review(reviewing());
    assert.equal(whole.heard.runs[0].thinking, "low");
});

test("asked how the document is, the assistant puts what it finds in the list", async () => {
    const { agent, heard } = playing(
        report(
            finding({
                against: { document: "document:p1/doc-2", section: "Dates", quote: "Livraison en 8 mois" },
            }),
        ),
        { tool: "clear_issues", given: { settled: [{ id: "i7", by: "6 mois" }] } },
        "Solide, un point à régler.",
    );
    const { issues, text } = await agent.assist(
        assisting({
            request: "Le document est bon ?",
            others: [OTHER],
            issues: [WARRANTY],
            edited: [
                { heading: "1. Objet", before: "Sous 3 mois.", now: "Sous 4 mois." },
                { heading: "2. Calendrier", before: null, now: "Six mois." },
            ],
        }),
    );
    assert.equal(text, "Solide, un point à régler.");
    assert.equal(issues.found[0].against.document.id, "doc-2");
    assert.deepEqual(issues.cleared, ["i7"]);
    assert.match(
        heard.prompts[0],
        /since your last answer[\s\S]*BEFORE[\s\S]*Sous 3 mois[\s\S]*NOW[\s\S]*Sous 4 mois/,
    );
});

const listed = (id, more = {}) => ({
    question: { id, prompt: `Question ${id} ?`, input: { type: "text" } },
    status: "open",
    to: [],
    answer: null,
    ...more,
});

test("the assistant adds typed questions to the list, and is told what is wrong with one", async () => {
    const ask = (question) => ({ tool: "ask_questions", given: { questions: [question] } });
    const choice = {
        id: "delivery-place",
        prompt: "Où les camions sont-ils livrés ?",
        input: { type: "choice", options: [{ label: "Au dépôt de Blida" }, { label: "Au port" }] },
    };
    const { agent, heard } = playing(
        ask({ ...choice, id: "known" }),
        ask({ ...choice, input: { type: "choice" } }),
        ask(choice),
        "Il manque le lieu.",
    );
    const { asked, settled } = await agent.assist(
        assisting({ request: "Que manque-t-il dans le document ?", questions: [listed("known")] }),
    );
    assert.match(heard.refusals[0], /already asked/);
    assert.match(heard.refusals[1], /needs `options`/);
    assert.deepEqual(
        asked.map(({ id, input }) => [id, input.type, input.options.length]),
        [["delivery-place", "choice", 2]],
    );
    assert.deepEqual(settled, []);
    assert.match(heard.prompts[0], /- known: Question known \? \(open\)/);
});

test("an answer given in the chat settles its question, in the shape of its input", async () => {
    const settle = (id, answer) => ({ tool: "settle_question", given: { id, answer } });
    const days = { type: "amount", unit: "jours", min: 0, max: 90, step: 1, range: false };
    const { agent, heard } = playing(
        settle("nope", "1"),
        settle("delay", "soon"),
        settle("delay", "30"),
        settle("gone"),
        "Noté.",
    );
    const { settled } = await agent.assist(
        assisting({
            questions: [
                listed("delay", { question: { id: "delay", prompt: "Quel délai ?", input: days } }),
                listed("gone", { status: "waiting", to: [{ name: "Lina", email: "lina@example.com" }] }),
            ],
        }),
    );
    assert.match(heard.refusals[0], /There is no question "nope"/);
    assert.match(heard.refusals[1], /one number, in jours/);
    assert.deepEqual(settled, [
        { id: "delay", answer: { value: [30], text: "30 jours" } },
        { id: "gone", answer: null },
    ]);
    assert.match(heard.prompts[0], /sent to Lina/);
});

test("an approved document has no tool to change it", async () => {
    const { agent, heard } = playing("Non.");
    await agent.assist(assisting({ locked: true }));
    assert.ok(!heard.runs[0].tools.some(({ name }) => name.startsWith("propose_")));
    assert.match(heard.prompts[0], /answer only/);
});

test("look-ups are limited, and what they give can be cited", async () => {
    const search = { tool: "search", given: { query: "caution" } };
    const read = { tool: "read", given: { address: "knowledge:ouvrage/procurement%2Fguarantees" } };
    const { agent, heard } = playing(
        search,
        read,
        { tool: "read", given: { address: "knowledge:company/x" } },
        ...Array.from({ length: 12 }, () => search),
        "Fin.",
    );
    await agent.assist(assisting());
    assert.deepEqual(heard.answers.slice(0, 1), ["Only passages you already have."]);
    assert.match(heard.answers[1], /Le texte entier/);
    assert.match(heard.answers[2], /nothing at this address/);
    assert.match(heard.answers.at(-1), /No look-ups are left/);
});

test("only pages the search gave can be opened", async () => {
    const page = (address) => ({ tool: "open_page", given: { address } });
    const opened = [];
    const { agent, heard } = playing(
        page("https://example.com/seuils"),
        { tool: "web_search", given: { query: "seuil" } },
        page("https://evil.example/?q=secret"),
        page("https://example.com/seuils"),
        "Fin.",
    );
    await agent.assist(
        assisting({
            openPage: async (url) => {
                opened.push(url);
                return { url, title: "Seuils", text: "Article 13 : 12 millions." };
            },
        }),
    );
    assert.equal(heard.refusals.length, 2);
    assert.deepEqual(opened, ["https://example.com/seuils"]);
    assert.match(heard.answers.at(-1), /Article 13/);
});

test("buttons are offered, checked, and never pressed", async () => {
    const button = (given) => ({ tool: "offer_button", given });
    const { agent, heard } = playing(
        button({ type: "submit" }),
        button({ type: "open", address: "document:p9/d9", prompt: "x" }),
        button({ type: "detail", field: "dueOn", value: "demain" }),
        button({ type: "send", question: "nope", people: ["person:lina%40example.com"] }),
        button({ type: "open", address: "document:p2/d2", prompt: "Passe à 5 mois" }),
        button({ type: "detail", field: "dueOn", value: "2027-01-15" }),
        button({ type: "send", question: "delay", people: ["person:lina%40example.com"] }),
        button({ type: "create", title: "Garage", prompt: "Un garage" }),
        "Voilà.",
    );
    const { offers } = await agent.assist(
        assisting({ offers: ["open", "create", "detail", "send"], questions: [listed("delay")] }),
    );
    assert.match(heard.refusals[0], /`type` is one of/);
    assert.match(heard.refusals[1], /There is no document/);
    assert.match(heard.refusals[2], /can't be the value/);
    assert.match(heard.refusals[3], /id of an open question: delay/);
    assert.match(heard.refusals[4], /Three buttons/);
    assert.deepEqual(
        offers.map(({ type }) => type),
        ["open", "detail", "send"],
    );
    assert.deepEqual(offers[2].to, [{ name: "Lina Exemple", email: "lina@example.com" }]);
});

test("a comparison needs both texts read, and passages that stand in them", async () => {
    const compare = (findings) => ({
        tool: "compare_documents",
        given: { documents: ["document:p2/d2"], findings },
    });
    const here = { section: "Objet", quote: "sous 4 mois" };
    const there = { section: "Délais", quote: "sous 6 mois" };
    const finding = { type: "contradiction", summary: "4 mois ou 6 mois", here, there };
    const { agent, heard } = playing(
        compare([finding]),
        { tool: "read", given: { address: "document:p2/d2" } },
        compare([{ ...finding, there: { ...there, quote: "sous 9 mois" } }]),
        compare([
            finding,
            { type: "gap", summary: "Le garage", there: { section: "Garage", quote: "12 places" } },
        ]),
        "Ils se contredisent.",
    );
    const { comparison } = await agent.assist(assisting());
    assert.match(heard.refusals[0], /Read "Quai du port" first/);
    assert.match(heard.refusals[1], /finding 1: "sous 9 mois" isn't in the other one/);
    assert.deepEqual(
        comparison.findings.map(({ type, here, there }) => [
            type,
            here?.quote,
            there?.quote,
            there?.document,
        ]),
        [
            ["contradiction", "sous 4\u00a0mois", "sous 6 mois", "d2"],
            ["gap", undefined, "12 places", "d2"],
        ],
    );
});

test("an answer without a word is asked for once", async () => {
    const { agent, heard } = playing("", "Voilà.");
    assert.equal((await agent.assist(assisting())).text, "Voilà.");
    assert.match(heard.prompts[1], /Write your reply/);
});

test("the default model has a price ceiling; another one has none, or nobody would serve it", () => {
    assert.equal(agentModel().id, DEFAULT_AGENT_MODEL);
    assert.ok(agentModel().compat.openRouterRouting.max_price);
    assert.ok(
        agentModel(undefined, { waiting: true }).compat.openRouterRouting.max_price.completion >
            agentModel().compat.openRouterRouting.max_price.completion,
    );
    assert.deepEqual(agentModel("other/model").compat.openRouterRouting, { sort: "throughput" });
});
