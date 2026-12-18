/** A file or a note of the seeded knowledge base. With `file`, a PDF is made of the text. */
export type SeedSource = {
    title: string;
    by: string;
    daysAgo: number;
    /** Names of seeded projects. */
    projects: string[];
    file?: string;
    locale: "en" | "fr";
    /** What the agent says of a file it has read. */
    summary: string;
    markdown: string;
};

const SARA = "sara@example.com";
const KARIM = "karim@example.com";
const LEILA = "leila@example.com";
const NADIA = "nadia@example.com";

export const SEED_SOURCES: SeedSource[] = [
    {
        title: "About Atlas Conseil",
        by: SARA,
        daysAgo: 20.9,
        projects: [],
        locale: "en",
        summary: "",
        markdown: `Atlas Conseil is a consulting firm based in Algiers. It writes requirement documents and follows projects for schools, inspection firms and public bodies.

## Activities

- Requirement documents: cahiers des charges, business and product requirements, terms of reference
- Help to owners during a tender, from the first need to the choice of a supplier
- Follow-up of software and building projects until acceptance

## Organisation

- Founded in 2014
- 38 people in Algiers and Oran
- Works in French and English; documents for public buyers are in French

## How we write

- Each requirement has a number and says how it is checked
- A figure nobody gave is an open question, never a guess`,
    },
    {
        title: "Writing rules",
        by: LEILA,
        daysAgo: 16.8,
        projects: [],
        locale: "en",
        summary: "",
        markdown: `The words we use, so that two documents never name the same thing twice.

| We write | We don't write |
| --- | --- |
| must | should, has to, will |
| working day | day, business day |
| supplier | vendor, provider, contractor |
| acceptance | reception, sign-off |

- A delay is always in working days or in months, with its starting point.
- An amount is in dinars, taxes excluded, unless the sentence says otherwise.
- Avoid “quickly”, “modern”, “if possible” and “etc.”: nobody can check them.`,
    },
    {
        title: "Purchasing procedure",
        by: KARIM,
        daysAgo: 14.6,
        projects: [],
        file: "Purchasing procedure.pdf",
        locale: "en",
        summary:
            "Who approves a purchase at each amount, how many quotes are asked for, and the penalties and guarantees every contract holds.",
        markdown: `Applies to every purchase made for the firm or on behalf of a client.

## 1. Who approves what

| Amount, taxes excluded | Quotes | Approved by |
| --- | --- | --- |
| Up to 500,000 DA | 1 | Project director |
| From 500,000 to 5,000,000 DA | 3 | Head of finance |
| Over 5,000,000 DA | Call for tenders | Purchasing committee |

## 2. What every contract holds

- A penalty of 1/1000 of the contract for each day late, capped at 10%
- A performance guarantee of 5%, given back at final acceptance
- An advance of 15% at most, against a bank guarantee

## 3. The purchasing committee

It meets on the first and third Monday of the month. A file reaches its secretary five working days before.`,
    },
    {
        title: "Sahel Contrôle: security rules for suppliers",
        by: NADIA,
        daysAgo: 9.8,
        projects: ["Site inspections on a tablet"],
        file: "Sahel Controle - security rules.pdf",
        locale: "en",
        summary:
            "Where inspection reports may be hosted, how inspectors sign in, and what each system logs and keeps.",
        markdown: `## 1. Hosting

Reports and photos stay on servers located in Algeria, backups included. Backups are made every night and tried once a quarter.

## 2. Access

- Staff sign in with the company directory and a second factor.
- A session in the office ends after 10 minutes without activity. On a tablet, it lasts the day.
- An account with no use for 60 days is closed.

## 3. Logs

Every reading and every change of a report is logged with its author and its time. Logs are kept for 5 years.

## 4. Incidents

The supplier tells Sahel Contrôle of an incident within 4 hours of finding it, and sends a written report within 3 working days.`,
    },
    {
        title: "Visite du terrain à Djelfa",
        by: KARIM,
        daysAgo: 5.9,
        projects: ["Lycée El Nour à Djelfa"],
        file: "Visite du terrain - Djelfa.pdf",
        locale: "fr",
        summary:
            "Ce qui a été relevé sur le terrain du lycée : accès, pente, réseaux, voisinage, et ce que la direction demande.",
        markdown: `Visite du terrain avec la direction du Groupe scolaire El Nour.

## 1. Le terrain

- 2,4 hectares, pente de 3 % vers le sud
- Accès par une seule route, au sud ; largeur de 6 m
- Vent de sable d'ouest au printemps

## 2. Les réseaux

| Réseau | Distance | Remarque |
| --- | --- | --- |
| Eau | En limite | Coupures de deux jours en été |
| Électricité | 180 m | Poste à créer |
| Assainissement | 240 m | Au sud, dans le sens de la pente |

## 3. Ce que demande la direction

- Un accès des livraisons séparé de celui des élèves
- Le réfectoire utilisable le week-end sans ouvrir le lycée
- De l'ombre dans la cour dès la première année`,
    },
    {
        title: "Meeting with the site teams",
        by: NADIA,
        daysAgo: 4.1,
        projects: ["Site inspections on a tablet", "Lycée El Nour à Djelfa"],
        locale: "en",
        summary: "",
        markdown: `What inspectors and foremen said on the site of a school in Djelfa about working with a tablet.

- Gloves: buttons must be at least 15 mm wide.
- Sun: white text on a dark ground can't be read outside.
- The battery must last a shift of 9 hours with the screen on.
- Nobody trusts an application that doesn't say what was sent and what wasn't.`,
    },
];
