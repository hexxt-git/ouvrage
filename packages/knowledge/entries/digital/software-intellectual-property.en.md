---
title: Who owns software developed to order
summary: Who owns software that was commissioned or written by an employee, and which assignment or licence clauses to include.
topics: [intellectual property, copyright, software, source code, ONDA, assignment of rights, licence]
kinds: [cdc, tdr, prd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Ordonnance n° 03-05 du 19 juillet 2003, droits d'auteur et droits voisins (JO n° 44 de 2003)
      url: https://www.joradp.dz/FTP/jo-francais/2003/F2003044.pdf
---

Software is protected by copyright as soon as it is created. Ordonnance n° 03-05 gives the client who commissions it the rights for the intended purpose, unless a clause says otherwise. That rule leaves grey areas (reuse, modification, resale), which the contract must settle.

## What the law says

- A computer program is a protected work (article 4), and so are databases (article 5). Ideas are not (article 7).
- **Commission**: the client holds the rights within the purpose for which the work was made, unless otherwise agreed (article 20).
- **Employee**: the employer holds the exploitation rights within the same limit (article 19).
- The author's moral rights cannot be assigned (article 21).
- A lawful user may make one backup copy (articles 52 and 53).
- Protection lasts for the author's life and fifty years after (article 54).
- Infringement carries six months to three years in prison and a fine of 500,000 to 1,000,000 DA (article 153).

A program as such cannot be patented.

## An assignment must be precise

An assignment is made in writing (article 62). It states the nature of the rights assigned, the economic terms, the form and duration of exploitation, and the territory (article 64). If one of these points is missing, except the territory, the author can have the assignment annulled. The client passes the rights on only with the author's express authorisation, which can be given in the contract itself (article 70).

## Declaring to the ONDA

A work can be declared to the ONDA (Office national des droits d'auteur et des droits voisins, the national copyright office). The declaration creates a presumption of ownership (article 13), but it is not a condition of the rights (article 136). Ask the office for the documents and fees.

## In a requirements document

- Separate four sets: code written for the project, the supplier's earlier components, open-source software, third-party licences.
- State for each one: assignment or licence, permitted uses, duration, territory, included in the price or not.
- Ask for the source code, its history, the build scripts and the documentation at each delivery, not only at the end.
- Require the list of open-source components with their licence, and approval before using any component with a restrictive licence.
- Cover mockups, texts, data and trained models too.
- Have the supplier guarantee that its employees and subcontractors have assigned their rights to it.
- For licensed software, provide for source code escrow with a third party.
