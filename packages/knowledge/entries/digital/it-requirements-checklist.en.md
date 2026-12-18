---
title: What an IT requirements document contains
summary: The sections to cover for a software project in Algeria, including security, acceptance, warranty and maintenance.
topics:
    [
        IT requirements,
        acceptance testing,
        tests,
        warranty,
        maintenance,
        security,
        non-functional requirements,
        deliverables,
    ]
kinds: [cdc, tdr, brd, srs]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ANSSI (France), Externalisation et sécurité des systèmes d'information, 2010 guide (in French)
      url: https://messervices.cyber.gouv.fr/documents-guides/2010-12-03_Guide_externalisation.pdf
    - title: W3C, Web Content Accessibility Guidelines (WCAG) 2.2
      url: https://www.w3.org/TR/WCAG22/
    - title: Loi n° 18-07 du 10 juin 2018, articles 12 à 14, 38 et 39 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
---

A good IT cahier des charges (requirements document) says what the system must do, at what level of quality, how that is verified and what happens after delivery. The costliest omissions concern data migration, acceptance and maintenance. This entry is a working list based on practice, not a template imposed by a text.

## The sections

1. Context, measurable goals and scope, with what is excluded.
2. Users, volumes and languages.
3. Functional requirements, numbered and ranked by priority.
4. Data: sources, migration, quality, retention.
5. Interfaces with other systems, and who is responsible for them.
6. Quality requirements: performance, availability, security, accessibility.
7. Hosting and compliance.
8. Deliverables, schedule, acceptance, training.
9. Warranty, maintenance, reversibility.

## Security of development

The guide of ANSSI, the French agency, recommends among other things checking inputs, limiting rights to what is needed, never writing a password in the code, keeping components up to date and relying on OWASP for the web. It includes a code review in acceptance, with fixes at the supplier's expense.

## Tests and acceptance

- One requirement = at least one acceptance criterion that can be observed.
- Say who supplies the test data. Without anonymisation, real data used in tests is still personal data.
- Separate factory acceptance, acceptance on the client's site and a trial period.
- Define severities (blocking, major, minor) and the threshold that allows acceptance.
- Test the restoring of a backup, the load and the access rights.

## Warranty and maintenance

- **Corrective**: defects, with times by severity.
- **Security**: component patches, with a maximum time for a critical flaw.
- **Evolutionary**: new requests, with a unit price or a package of days.

Set the length of the warranty, when it starts, and the date when paid maintenance begins.

## Frequent omissions

- The formality with the ANPDP (the data protection authority) before go-live.
- Ownership of the code and the mockups.
- Arabic versions of PDFs, emails and error messages.
- The real bandwidth of remote sites, and working offline.
- The yearly cost of licences, hosting and SMS.
- The person who validates on the client's side, and how fast they answer.
