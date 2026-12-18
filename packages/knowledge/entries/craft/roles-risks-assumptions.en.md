---
title: Roles, risks and assumptions
summary: How to fill in a RACI matrix, keep a risk register and write down a project's assumptions.
topics: [RACI, responsibilities, risk register, assumptions, dependencies, governance]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Responsibility assignment matrix (Wikipedia)
      url: https://en.wikipedia.org/wiki/Responsibility_assignment_matrix
    - title: Technical Risk Management, section 6.4 (NASA Systems Engineering Handbook)
      url: https://www.nasa.gov/reference/6-4-technical-risk-management/
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

Three short tables prevent many misunderstandings: who does what (RACI), what can go wrong (risks) and what is held to be true without having been checked (assumptions).

## The RACI matrix

- **R**, responsible: does the work. At least one is needed.
- **A**, accountable: approves and answers for the result. Only one per line.
- **C**, consulted: gives an opinion before the decision.
- **I**, informed: is told afterwards.

| Task                     | Buyer | Supplier | Inspection body |
| ------------------------ | ----- | -------- | --------------- |
| Write the specifications | A, R  | C        | C               |
| Build                    | I     | A, R     | I               |
| Check conformity         | A     | C        | R               |
| Pronounce acceptance     | A, R  | C        | C               |

Warning signs: a line with no A, two As, a line full of Cs, one person holding every R. Use positions, not names. In French, spell out the key: "responsable" translates both R and A.

## The risk register

A risk is described by a scenario, its likelihood and its consequences: "If imported equipment is held at customs for more than three weeks, then assembly starts in summer, and the site loses a month."

| Field                | Content                                                        |
| -------------------- | -------------------------------------------------------------- |
| Statement            | if… then…                                                      |
| Likelihood, severity | a defined scale, from 1 to 5                                   |
| Mitigation           | what is done beforehand                                        |
| Contingency plan     | what is done if it happens, and the threshold that triggers it |
| Owner                | one person                                                     |
| Review date          | at every steering meeting                                      |

Go through four families: technical, cost, schedule, and what comes from outside (regulation, suppliers, currency, climate).

## Assumptions, constraints, dependencies

- Assumption: held to be true, to be confirmed ("the site has water and electricity"). State who confirms it and by when.
- Constraint: imposed, not negotiable ("no works during the tourist season").
- Dependency: provided by a third party ("permit from the commune").

A false assumption becomes a risk that has happened: write what then changes in price and time.

## In a requirements document

Risks to examine for a project in Algeria: import and foreign currency transfer times, administrative permits, water and power on site, heat and sand winds in the South, a legal text changing during the project, the departure of a key person.

Often forgotten: stating what the buyer must provide, and by what date. A delay by the buyer on this point is not the supplier's fault.
