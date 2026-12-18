---
title: Outsourcing, service levels and reversibility
summary: The clauses to plan for when a supplier hosts, runs or maintains a system, and how to leave it.
topics:
    [
        managed services,
        outsourcing,
        SLA,
        service level,
        reversibility,
        exit plan,
        security assurance plan,
        penalties,
    ]
kinds: [cdc, tdr, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: ANSSI (France), Externalisation et sécurité des systèmes d'information, 2010 guide (in French)
      url: https://messervices.cyber.gouv.fr/documents-guides/2010-12-03_Guide_externalisation.pdf
    - title: Loi n° 18-07 du 10 juin 2018, article 39 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: Décret présidentiel n° 26-07 du 7 janvier 2026, article 5 (JO n° 4 de 2026)
      url: https://www.joradp.dz/FTP/jo-francais/2026/F2026004.pdf
    - title: Arrêté du 27 juillet 2022, cloud standard specifications, article 21 (JO n° 66 de 2022)
      url: https://www.joradp.dz/FTP/jo-francais/2022/F2022066.pdf
---

An operations contract is judged on three points: service levels that can be measured, security described in writing, and an exit prepared from the start. The guide of ANSSI, the French cybersecurity agency, gives a good outline. It has no legal force in Algeria: the duties come from Algerian texts.

## Algerian duties

- A processor of personal data is bound by a written contract and acts only on instructions (loi 18-07, article 39).
- A public body puts security and confidentiality clauses in its contracts (décret 26-07, article 5).
- An authorised cloud provider returns and then erases the data on cessation or withdrawal (standard specifications, article 21).

## Service levels

For each one, define the indicator, how it is measured, the period and the penalty:

- availability rate, separating working and non-working hours;
- maximum length of an interruption;
- response time of the main screens;
- response time and restoration time, by severity;
- recovery time and accepted data loss after a disaster.

Say who measures, with which tool, and whether planned outages are excluded.

## Security assurance plan

In the bid, the candidate describes how it will meet the requirements: organisation, access, backups, incidents, subcontractors, controls. The document becomes part of the contract. The client keeps a right of audit, whose scope, frequency and notice are set.

Remote maintenance needs its own rules: opened on request, named accounts, a log, a dedicated gateway.

## Reversibility

The client must be able to take the service back or hand it to someone else. Plan for:

- the cases that trigger it and the notice;
- the list of items handed over: data, code, configurations, documentation, accounts, domain names;
- the formats, open and documented;
- help and training for whoever takes over, at a price known in advance;
- the service level kept up during the transition;
- deletion of the data, with a certificate.

## In a requirements document

- Ask for a reversibility plan in the first months, then a trial export every year.
- Have reversibility priced in the bid. A price set on the way out is hard to negotiate.
- Cap the penalties, but set a threshold for termination.
- Require the client's agreement before any new subcontractor or any move of the data.
