---
title: Glossary and traceability
summary: How to define a document's terms and link each requirement to its source and its check.
topics: [glossary, definitions, traceability, traceability matrix, identifier, abbreviations]
kinds: []
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Requirements Management, section 6.2 (NASA Systems Engineering Handbook)
      url: https://www.nasa.gov/reference/6-2-requirements-management/
    - title: Appendix D, Requirements Verification Matrix (NASA)
      url: https://www.nasa.gov/reference/appendix-d-requirements-verification-matrix/
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

A glossary makes sure each word has one meaning. Traceability makes sure each requirement has a reason and a check. Both fit in two tables, started on the first page and not at the end.

## The glossary

Include the terms that change an obligation ("commissioning", "working day", "major incident"), abbreviations and the company's own words. Leave everyday words out.

A good definition:

- takes one or two sentences and does not repeat the word it defines;
- contains no obligation: "the supplier shall…" belongs in a clause;
- refers to the legal text when the term has a legal meaning;
- gives the French or Arabic equivalent if the document exists in two languages.

Then use the term exactly as defined, with the same capital letter.

## Identifiers

Number each requirement with a prefix and a number that never changes: `REQ-014`. A deleted requirement keeps its number, marked "deleted". Do not use the chapter number, which moves at every revision.

## The traceability matrix

| Identifier | Requirement          | Source | Met by       | Check     | Status |
| ---------- | -------------------- | ------ | ------------ | --------- | ------ |
| REQ-014    | Alert in under 5 min | BR-03  | Alert module | Test T-22 | Passed |

It reads both ways:

- upwards: a requirement with no source may be useless, or added without agreement;
- downwards: a need with no requirement was forgotten, a requirement with no check will never be verified.

Put only obligations ("shall") in the verification matrix, not recommendations.

## Across a project's documents

A project often holds a BRD, a cahier des charges and specifications. The chain runs: objective, business requirement, functional or technical requirement, test, acceptance. When one document changes, the matrix shows which others to reread.

## In a requirements document

- Put the glossary at the start, or announce it there if it is an annex.
- Say which one wins if a definition differs between documents.
- Ask bidders to fill in a compliance matrix: for each requirement, "compliant", "partly compliant" or "not compliant", with a comment.
- Use the same matrix again at acceptance.

Often forgotten: contract terms ("titulaire", "maître d'ouvrage", "service contractant", that is, contractor, project owner, contracting authority) that sometimes name the same party in several ways.
