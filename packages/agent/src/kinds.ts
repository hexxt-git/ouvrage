import type { DocumentKind } from "@ouvrage/shared";

export const KIND_NAMES: Record<DocumentKind, string> = {
    cdc: "cahier des charges",
    tdr: "terms of reference (termes de référence)",
    prd: "product requirements document (PRD)",
    brd: "business requirements document (BRD)",
    srs: "software requirements specification (SRS)",
    frd: "functional requirements document (FRD)",
    other: "requirements document",
};

type Guide = {
    /** When this is the document to write. */
    when: string;
    /** What has to be settled before it can be written. */
    settle: string;
    /** Its usual parts in Algeria, in order. */
    parts: string;
    /** What it must not go without. */
    checks: string;
};

export const KIND_GUIDES: Record<DocumentKind, Guide> = {
    cdc: {
        when: "goods, works or services are bought from an outside company (tender, consultation, direct contract): supplies, vehicles, construction, maintenance, software made or supplied by someone else",
        settle: "what is bought, with quantities and lots; where and how it is used; technical level wanted (for software: what it must do for whom, how many users and files, what it connects to, languages, speed, hosting; for works: buildings and rooms with their number, the site, networks, who designs, who supervises and who controls; the warranty runs from provisional to final acceptance, the ten-year liability is the law's and isn't asked; for services: equipment or sites covered, hours, response times); how the contractor is chosen (public buyer or not, procedure, eligibility, criteria and weights); budget (kept out of the document); delivery or completion dates; payment, guarantees; who does what; acceptance, warranty, penalties",
        parts: `1. Purpose and context (objet)
2. Scope and lots (consistance des prestations, allotissement), with a table of quantities
3. Conditions of use or of the site
4. Technical requirements (prescriptions techniques)
5. Who does what (obligations des parties)
6. Deadlines and delivery (délais d'exécution, lieux de livraison)
7. Acceptance and warranty (réception provisoire, garantie, réception définitive)
8. Price and payment (forme et nature des prix, modalités de paiement)
9. Guarantees, penalties and termination (cautions, pénalités de retard, résiliation)
10. When bidders compete: who may bid, what the bid holds (dossier de candidature, offre technique, offre financière) and how bids are judged (critères et pondération)
11. Disputes and applicable law
12. Annexes (bordereau des prix unitaires, détail quantitatif et estimatif, forms and plans), listed only
A public buyer's file separates the instructions to bidders from the special terms of the contract (cahier des prescriptions spéciales): put part 10 first, then the contract. Anyone else keeps this order.`,
        checks: "quantities that add up; a delivery date and place; who accepts and on what test; warranty; penalties with a rate and a ceiling; payment terms; criteria with weights when bidders compete; termination; disputes",
    },
    tdr: {
        when: "a study, an audit, a mission, training or advice is asked of a consultant or an engineering office: the result is knowledge, a report or supervision",
        settle: "the situation and why the mission is needed; goals and questions to answer; tasks and limits; deliverables with form, language and dates; length and place; the team and experience wanted; what the client provides; who follows and approves the work; how the consultant is chosen and paid",
        parts: `1. Context and justification
2. Goals, general and specific (objectifs)
3. Scope of the mission (étendue de la mission)
4. Tasks expected (tâches)
5. Deliverables (livrables), as a table: what, form, date, who approves
6. Method expected
7. Length, place and calendar
8. Profile and experience of the team
9. What the client provides, steering and approval (pilotage, validation)
10. Payment, tied to approved deliverables
11. Bids and how they are judged, when consultants compete
12. Confidentiality and ownership of the results
13. Annexes, listed only`,
        checks: "each task leads to a deliverable; each deliverable has a date and someone who approves it; the profile asked fits the tasks; ownership of the results; confidentiality",
    },
    prd: {
        when: "a team describes a product or a feature that it will build itself, for its users",
        settle: "the problem and who has it; goals and how success is measured; users and their situations; what the first version does and leaves out; important flows; limits (data, security, languages, devices, connections to other systems); release dates; risks and open points",
        parts: `1. Problem and context
2. Goals and success measures, each with a figure and a date
3. Users
4. Scope: in the first version, later, never
5. What it does: user stories with acceptance criteria, by flow
6. Requirements other than features (speed, security, personal data, languages, accessibility)
7. Dependencies and constraints
8. Release plan
9. Risks
10. Open questions`,
        checks: "each goal has a measure; each story can be tested; what is out of scope; personal data",
    },
    brd: {
        when: "an organisation decides on a change (process, reorganisation, programme, investment, large system) and has to agree on what the business needs before anyone designs the solution",
        settle: "the business problem and what it costs; goals with figures; who is affected and who decides; how the work is done now and how it should be; business rules; scope and limits; budget and expected gains; dates; risks",
        parts: `1. Summary
2. Context and business problem
3. Goals and measures
4. Stakeholders and who decides
5. Present situation
6. Wanted situation
7. Scope: in and out
8. Business requirements, numbered, each with a priority and the goal it serves (table)
9. Business rules
10. Constraints and assumptions
11. Cost, gains and calendar
12. Risks
13. Acceptance`,
        checks: "each requirement serves a goal and has a priority; who decides; measures with a starting value; scope limits",
    },
    srs: {
        when: "developers, inside or outside, need the complete and testable specification of a software system",
        settle: "what the system is for and its limits; kinds of users and their rights; functions by module; data kept and exchanged; links with other systems; speed, availability, security, personal data, hosting; languages; environment; migration; acceptance tests",
        parts: `1. Introduction: purpose, scope, terms
2. Overview: context, users, constraints, assumptions
3. Functional requirements by module, numbered, each testable
4. Data
5. Interfaces: users, other systems, equipment
6. Quality requirements, with figures: speed, capacity, availability, security, personal data, languages
7. Hosting, backup and recovery
8. Migration and going live
9. Verification: how each group of requirements is tested
10. Open points`,
        checks: "one requirement per statement, numbered; figures for speed, capacity and availability; rights by role; errors and exceptions; backup and recovery; hosting of personal data",
    },
    frd: {
        when: "the business need is already agreed and one has to describe in detail how the functions behave",
        settle: "the functions and their priority; who uses them and with what rights; steps of each process with its exceptions; rules and calculations; fields, screens, documents and reports; links with other systems; acceptance",
        parts: `1. Purpose and scope
2. Users and rights (table)
3. Functions, one part each: goal, steps, rules, exceptions, acceptance criteria
4. Data and fields
5. Documents and reports
6. Exchanges with other systems
7. Messages and errors
8. Acceptance
9. Open points`,
        checks: "each function has its exceptions and acceptance criteria; rights by role; rules with exact values",
    },
    other: {
        when: "none of the others fits",
        settle: "the goal; who it is for; what is required; limits; dates; who does what; how one knows it is done",
        parts: "Purpose, context, scope, requirements, roles, calendar, acceptance, open points",
        checks: "requirements that can be tested; dates; who is in charge; how it is accepted",
    },
};
