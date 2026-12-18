import type { SourceDetails } from "./knowledge.js";
import type { Person } from "./projects.js";

/** A made-up library for a demo workspace, where files are stored but never read. */

const SARA: Person = { name: "Sara Amrani", email: "samrani@example.com" };
const KARIM: Person = { name: "Karim Meziane", email: "kmeziane@example.com" };
const LEILA: Person = { name: "Leïla Rahmani", email: "lrahmani@example.com" };

const HOUR = 3_600_000;

type SampleSource = Omit<SourceDetails, "createdAt" | "updatedAt"> & { hours: number };

const SOURCES: SampleSource[] = [
    {
        id: "sample-purchasing",
        projects: [],
        title: "Purchasing procedure 2026",
        file: {
            name: "Purchasing procedure 2026.pdf",
            mime: "application/pdf",
            size: 1_840_000,
        },
        summary:
            "Who approves a purchase at each amount, how many quotes are asked for and what a supplier's file holds.",
        status: "ready",
        addedBy: SARA,
        hours: 30,
        markdown: `# Purchasing procedure 2026

Applies to every purchase made for the company or on behalf of a client, from 1 January 2026.

## 1. Who approves what

| Amount, before tax | Quotes asked for | Approved by |
| --- | --- | --- |
| Up to 500,000 DA | 1 | Head of department |
| From 500,000 to 5,000,000 DA | 3 | Head of purchasing |
| Over 5,000,000 DA | Call for tenders | Purchasing committee |

The committee meets on the first and third Monday of the month. A file reaches its secretary five working days before.

## 2. What a supplier's file holds

- An extract of the trade register less than three months old
- The tax and social security certificates
- Two references of the same size, with someone to call
- The signed code of conduct

## 3. Opening and comparing the offers

Offers are opened by two people from different departments, who sign the record together. The technical offer is marked first. The price is read only for the offers that reach 60 points out of 100.

## 4. After the order

The department that asked for the purchase checks the delivery within eight days. Payment follows 30 days after the signed acceptance record.`,
    },
    {
        id: "sample-hosting",
        projects: [],
        title: "Hosting and security rules",
        file: {
            name: "IT-security-rules-v4.docx",
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            size: 412_000,
        },
        summary: "Where data is hosted, how people sign in, and what every new system must log and back up.",
        status: "ready",
        addedBy: KARIM,
        hours: 76,
        markdown: `# Hosting and security rules, version 4

## Hosting

Systems that hold data about customers or staff run in a data centre in Algeria. Test environments never hold real data.

## Signing in

1. Staff sign in with the company directory.
2. A second factor is asked for outside the office network.
3. An account left unused for 90 days is closed.

## Logs and backups

Every change to a record is logged with who made it and when, and kept for 12 months. Backups run every night, and one is restored as a test each quarter.`,
    },
    {
        id: "sample-words",
        projects: [],
        title: "Words we use",
        file: null,
        summary: "",
        status: "ready",
        addedBy: LEILA,
        hours: 190,
        markdown: `Write the same thing the same way in every document.

- **Client**: whoever orders the work. Never "customer", which is the client's own.
- **Contractor**: the company that signs the contract. Its subcontractors are named as such.
- **Acceptance**: provisional on delivery, final once the warranty ends. Always say which one.
- **Days** are calendar days unless the text says working days.`,
    },
    {
        id: "sample-kora-brief",
        projects: [{ id: "kora", name: "Kora Hospital Network" }],
        title: "Notes from the visit to the Oran site",
        file: { name: "Visit Oran 12 Nov.pdf", mime: "application/pdf", size: 2_300_000 },
        summary:
            "What the hospital's staff asked for on site: access for ambulances, power and the pharmacy.",
        status: "ready",
        addedBy: KARIM,
        hours: 20,
        markdown: `# Visit to the Oran site

Present: the head of works, the head nurse, the project team.

## Access

Ambulances come in from the north gate only. The turning circle has to be at least 12 m wide.

## Power

The operating rooms need power back within 15 seconds. The present generator takes 40.

## Pharmacy

The cold room is kept between 2 and 8 °C, and an alarm rings at the guard's desk when it isn't.`,
    },
];

const dated = ({ hours, ...source }: SampleSource): SourceDetails => {
    const at = new Date(Date.now() - hours * HOUR);
    return { ...source, createdAt: at, updatedAt: at };
};

/** The newest first. */
export const sampleSources = (): SourceDetails[] =>
    [...SOURCES].sort((one, other) => one.hours - other.hours).map(dated);

export function sampleSource(id: string): SourceDetails | undefined {
    const source = SOURCES.find((item) => item.id === id);
    return source && dated(source);
}
