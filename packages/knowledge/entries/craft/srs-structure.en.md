---
title: Structure of an SRS
summary: The headings of a software requirements specification under ISO/IEC/IEEE 29148, and the questions that fill them.
topics: [SRS, software requirements specification, ISO 29148, interfaces, performance, verification]
kinds: [srs]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ISO/IEC/IEEE 29148:2018, contents and preview
      url: https://cdn.standards.iteh.ai/samples/72089/62bb2ea1ef8b4f33a80d984f826267c1/ISO-IEC-IEEE-29148-2018.pdf
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

An SRS (software requirements specification) states everything software must do and the qualities it must have, precisely enough to build and test it. The reference is ISO/IEC/IEEE 29148:2018, whose section 9.6 gives the headings. The full standard is sold; only its table of contents was read here.

## The standard's headings

| Heading                      | Question to ask                                       |
| ---------------------------- | ----------------------------------------------------- |
| Purpose, scope               | Which software, and what is not part of it?           |
| Product perspective          | Which systems does it connect to?                     |
| Product functions            | What are the main functions, in one page?             |
| User characteristics         | What level, what language, how often do they use it?  |
| Limitations                  | Which hardware, legal or operating constraints?       |
| Assumptions and dependencies | What must a third party provide, and when?            |
| Apportioning of requirements | What can wait for a later version?                    |
| External interfaces          | Which formats, protocols, error codes?                |
| Functions                    | Which inputs, processing and outputs?                 |
| Usability                    | Which task, in how long, with how many errors?        |
| Performance                  | How many simultaneous users, what response time?      |
| Logical database             | Which data, integrity rules and retention period?     |
| Design constraints           | What is imposed, and by whom?                         |
| Standards compliance         | Which standard, which edition?                        |
| System attributes            | Availability, security, maintainability, portability? |
| Verification                 | By test, inspection, demonstration or analysis?       |
| Supporting information       | Glossary, models, annexes?                            |

## SRS, BRD and FRD

The BRD says why and what the organisation wants. The FRD details how functions behave, for the business. The SRS covers functions and qualities, and is the basis for tests. The borders vary between companies: write at the top of the document what it covers and which document it derives from.

## The record for one requirement

A unique identifier, a one-sentence statement, a rationale, a source (business requirement, legal text), a priority, a verification method, a status. These fields prevent most disputes at acceptance.

## In a requirements document

- Write the error cases: network down, duplicate, missing data, insufficient rights.
- Put figures on performance, with a load and measurement conditions.
- Describe each interface from the caller's side and from the responder's.
- Often forgotten: logging, backup and restore, data migration, export, languages and writing direction, upgrades, end of life.
