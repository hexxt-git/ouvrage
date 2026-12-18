import type { SeedProject } from "./seed-projects.js";

const INSPECTION_FRD = `# Inspection report: functional specification

## 1. Purpose

Sahel Contrôle sends 45 inspectors to building sites every day. They write on paper and type the report in the evening. This document describes the tablet application that replaces the paper form.

## 2. The report screen

![The report screen, with its checkpoints and the photo of the one selected (AI-generated illustration, not binding)](seed:inspection.png)

- REQ-01. The application must show the checkpoints of the visit on the left, in the order of the inspection plan.
- REQ-02. Each checkpoint must be marked compliant, not compliant or not applicable.
- REQ-03. A checkpoint that isn't compliant must hold at least one photo and a remark.

## 3. Working offline

> [!WARNING]
> One site in three has no mobile network. Nothing the inspector types may depend on a connection.

- REQ-04. The application must keep every report on the tablet until the server has confirmed it.
- REQ-05. Photos must be sent when the connection is good enough.

## 4. Signature

1. The inspector reads the summary of the visit with the site manager.
2. Both sign on the tablet.
3. The application locks the report and gives it a number.

- REQ-06. A signed report must not be changed. A correction must be a new report that names the first one.

## 5. Roles

<!-- table: widths 150 auto auto auto -->
| Role | Writes | Signs | Reads |
| --- | --- | --- | --- |
| Inspector | Own visits | Own visits | Own visits |
| Team leader | No | No | Visits of the team |
| Site manager | No | The visit | The signed report |

## 6. Before the pilot

- [x] List of the 12 inspection plans in use
- [x] Two models of tablet tried on site
- [ ] Numbering of the reports agreed with the archive
- [ ] Text of the site manager's consent
`;

const VISITS_BRD = `# Site inspections: business requirements

## 1. Background

Sahel Contrôle inspects building works for 160 clients, schools and public buildings above all. Its 45 inspectors make 120 to 180 visits a day. Each visit is written on paper and typed in the evening, which takes 50 minutes per inspector and per day.

## 2. Objectives

| Objective | Today | Six months after launch |
| --- | --- | --- |
| Time spent typing, per inspector and per day | 50 minutes | 5 minutes |
| Time before the client has the report | 4 working days | 1 working day |
| Reports with a photo of each defect | 35% | 100% |

## 3. Scope

The project covers the visit, the report, its signature and its archive. Invoicing and the planning of visits stay in the present software.

## 4. Business requirements

- BR-1: An inspector must be able to finish a report before leaving the site.
- BR-2: The client must receive the signed report within 1 working day of the visit.
- BR-3: Every defect must be shown by at least one photo.
- BR-4: A signed report must be kept for 10 years.
- BR-5: The work must not depend on a network connection.

## 5. Constraints

The budget approved is 18 million DA, tablets included. Reports hold the names of site managers: they must stay on servers located in Algeria.

## 6. Planning

| Step | Date |
| --- | --- |
| Pilot with 8 inspectors, school sites in Djelfa and Algiers | 1 March 2027 |
| Algiers and Blida | 3 May 2027 |
| All inspectors | 1 July 2027 |
`;

const VISITS_PRD = `# Inspection app: product requirements

## 1. Problem

An inspector writes the same visit twice: on paper on the site, then on a computer in the evening. Photos stay on their phone and are lost. The client waits four days for the report.

## 2. Who it is for

- **Rachid, inspector.** He makes three or four visits a day, with gloves on and the sun on the screen.
- **Lynda, team leader.** She reads the reports of nine inspectors and calls back when something is serious.
- **The site manager.** They sign the report without having to install anything.

## 3. Goals and measures

| Goal | Measure |
| --- | --- |
| No evening typing | 90% of reports signed on the site |
| Proof | A photo for each defect |
| Trust | No report lost during the pilot |

## 4. The visit

1. The inspector opens the visit of the day, with its inspection plan.
2. They go through the checkpoints and take photos.
3. They read the summary with the site manager.
4. Both sign on the tablet.
5. The client receives the report within two working days of the visit.

## 5. Features

### 5.1 Inspection plans

The team leader must be able to change a plan without calling a developer. A visit already started keeps the plan it began with.

### 5.2 Photos

The inspector must be able to draw on a photo to show the defect. The application must open the camera quickly.

### 5.3 Serious defects

A defect that puts people in danger must reach the team leader by SMS within 5 minutes, or as soon as the tablet has a network.

## 6. Out of scope

Invoicing, the planning of visits, and access for clients to the archive.
`;

const TABLETS = `# Supply of 50 tablets: specifications

## 1. Purpose

Sahel Contrôle buys the tablets used by its inspectors on building sites: 45 in service and 5 spare ones. The application is developed under another contract.

## 2. Supplies

| Item | Quantity |
| --- | --- |
| Tablet, 10 to 11 inches | 50 |
| Shockproof case with a hand strap | 50 |
| Stylus that works with gloves | 60 |
| Car charger | 45 |

## 3. Requirements

- T-1. The tablet must resist dust and water jets, grade IP65 at least.
- T-2. It must still work after ten drops of 1.2 m onto concrete.
- T-3. The screen must reach 800 cd/m² to be read in the sun.
- T-4. The battery must last 9 hours with the screen on.
- T-5. The tablet must hold 128 GB and connect to 4G.

> [!IMPORTANT]
> Two models were tried on site in November 2026. A bid may offer another model if the supplier lends two of them for a week.

## 4. Delivery

The supplier must deliver 10 tablets by 15 February 2027 for the pilot, and the other 40 by 15 June 2027.

## 5. Warranty

The tablets are under warranty. A tablet that breaks down must be replaced within 5 working days.

## 6. Choosing the bid

| Criterion | Points |
| --- | --- |
| Price | 50 |
| Resistance and screen | 30 |
| Warranty and repair in Algeria | 20 |
`;

const SARA = "sara@example.com";
const KARIM = "karim@example.com";
const NADIA = "nadia@example.com";
const YANIS = "yanis@example.com";

const VISITS_TITLE = "Site inspections: business requirements";

/** The firm that inspects building works, schools above all. */
export const INSPECTION_PROJECTS: SeedProject[] = [
    {
        name: "Site inspections on a tablet",
        client: "Sahel Contrôle",
        brief: "Replace the paper form of 45 inspectors with a tablet application that works without a network, from the visit to the signed report.",
        by: SARA,
        daysAgo: 12,
        people: [NADIA, YANIS, KARIM],
        documents: [
            {
                title: VISITS_TITLE,
                kind: "brd",
                versions: [
                    { by: NADIA, daysAgo: 11.6, markdown: VISITS_BRD.slice(0, VISITS_BRD.indexOf("## 5.")) },
                    {
                        by: SARA,
                        daysAgo: 9.7,
                        markdown: VISITS_BRD.replace("18 million DA", "15 million DA"),
                    },
                    { by: NADIA, daysAgo: 8.8, markdown: VISITS_BRD },
                ],
                submitted: { by: NADIA, daysAgo: 8.7 },
                approved: { by: KARIM, daysAgo: 7.9 },
            },
            {
                title: "Inspection app: product requirements",
                kind: "prd",
                versions: [
                    { by: NADIA, daysAgo: 7.2, markdown: VISITS_PRD.slice(0, VISITS_PRD.indexOf("## 5.")) },
                    { by: NADIA, daysAgo: 5.1, markdown: VISITS_PRD },
                ],
                submitted: { by: NADIA, daysAgo: 5 },
                issues: [
                    {
                        category: "contradiction",
                        quote: "The client receives the report within two working days of the visit.",
                        section: "4. The visit",
                        summary: "The business requirements allow one working day, not two",
                        explanation:
                            "BR-2 was approved with a limit of 1 working day, which is also the objective.",
                        suggestion: "The client receives the report within 1 working day of the visit.",
                        against: {
                            title: VISITS_TITLE,
                            section: "4. Business requirements",
                            quote: "The client must receive the signed report within 1 working day of the visit.",
                        },
                    },
                    {
                        category: "ambiguity",
                        quote: "The application must open the camera quickly.",
                        section: "5.2 Photos",
                        summary: "“Quickly” can't be tested",
                        explanation: "No time is given, so neither the developer nor the pilot can check it.",
                        suggestion: "The application must open the camera in less than 1 second.",
                    },
                ],
                suggestions: [
                    "Compare it with the business requirements",
                    "Add acceptance criteria to each feature",
                ],
            },
            {
                title: "Inspection report: functional specification",
                kind: "frd",
                versions: [
                    {
                        by: NADIA,
                        daysAgo: 3.8,
                        markdown: INSPECTION_FRD.slice(0, INSPECTION_FRD.indexOf("## 4.")),
                    },
                    { by: YANIS, daysAgo: 1.2, markdown: INSPECTION_FRD },
                ],
                issues: [
                    {
                        category: "ambiguity",
                        quote: "Photos must be sent when the connection is good enough.",
                        section: "3. Working offline",
                        summary: "“Good enough” can't be tested",
                        explanation:
                            "No speed or type of network is given, so photos could wait for days or use up a data plan.",
                        suggestion:
                            "Photos must be sent over Wi-Fi, or over 4G when the inspector asks for it.",
                    },
                ],
                messages: [
                    { text: "Can a signed report be corrected?" },
                    {
                        answer: "No. REQ-06 locks it: a correction is a new report that names the first one. The document doesn't say who may write that second report; the inspector who signed, or the team leader, would both fit the roles in section 5.",
                    },
                ],
                suggestions: [
                    "Say who may correct a signed report",
                    "Draw the summary screen shown before the signature",
                    "Give the number of photos a report may hold",
                ],
            },
            {
                title: "Supply of 50 tablets: specifications",
                kind: "cdc",
                versions: [
                    { by: YANIS, daysAgo: 2.2, markdown: TABLETS.slice(0, TABLETS.indexOf("## 5.")) },
                    { by: KARIM, daysAgo: 0.5, markdown: TABLETS },
                ],
                issues: [
                    {
                        category: "missing",
                        quote: "The tablets are under warranty.",
                        section: "5. Warranty",
                        summary: "The warranty has no length",
                        explanation: "Without a length and a starting point, bids can't be compared on it.",
                        suggestion: "The tablets are under warranty for 3 years from their delivery.",
                    },
                ],
                suggestions: ["Add penalties for late delivery", "Say how the drop test is checked"],
            },
        ],
        interview: {
            by: SARA,
            daysAgo: 0.2,
            locale: "en",
            title: "Storage and sync: software requirements",
            kind: "srs",
            needs: [
                { id: "volume", label: "How much data a day", status: "covered" },
                { id: "conflicts", label: "What happens when two people change a report", status: "missing" },
                { id: "hosting", label: "Where the data is hosted", status: "partial" },
                { id: "priorities", label: "What matters most", status: "missing" },
            ],
            steps: [
                {
                    question: { id: "need", prompt: "What do you need?", input: { type: "longText" } },
                    answer: {
                        text: "The server side of the inspection app: it receives reports and photos from the tablets and keeps them for ten years.",
                        value: "The server side of the inspection app: it receives reports and photos from the tablets and keeps them for ten years.",
                    },
                },
                {
                    question: {
                        id: "reports",
                        prompt: "How many reports arrive on a normal day?",
                        needId: "volume",
                        input: { type: "amount", unit: "reports", min: 0, max: 500, step: 10, range: true },
                    },
                    answer: { text: "120 to 180 reports", value: [120, 180] },
                },
                {
                    question: {
                        id: "photos",
                        prompt: "What has to be kept with each report?",
                        needId: "volume",
                        input: {
                            type: "choice",
                            multiple: true,
                            other: true,
                            options: [
                                { value: "photos", label: "Full-size photos" },
                                { value: "position", label: "Where each photo was taken" },
                                { value: "signatures", label: "Both signatures" },
                            ],
                        },
                    },
                    answer: {
                        text: "Full-size photos, Both signatures",
                        value: { picked: ["photos", "signatures"], other: "" },
                    },
                },
                {
                    question: {
                        id: "hosting",
                        prompt: "Which data centre does the client already use?",
                        needId: "hosting",
                        input: { type: "text" },
                    },
                    sentTo: KARIM,
                },
            ],
            question: {
                id: "priorities",
                prompt: "What matters most when not everything fits?",
                help: "The first two decide the design.",
                needId: "priorities",
                input: {
                    type: "ranking",
                    items: [
                        "No report is ever lost",
                        "Reports arrive within a minute",
                        "Low running cost",
                        "Easy to search ten years later",
                    ],
                },
            },
        },
    },
];
