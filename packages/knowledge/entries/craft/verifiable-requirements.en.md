---
title: Writing a verifiable requirement
summary: How to write a requirement that can be checked, with the right verbs, a threshold and acceptance criteria.
topics: [requirement, ISO 29148, RFC 2119, SMART, shall, must, acceptance criteria, verification]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
    - title: RFC 2119, Key words for use in RFCs to Indicate Requirement Levels
      url: https://www.rfc-editor.org/rfc/rfc2119.txt
    - title: ImReq, paper summarising the nine characteristics of ISO/IEC/IEEE 29148:2018
      url: https://arxiv.org/pdf/2611.36969
    - title: SMART criteria (Wikipedia)
      url: https://en.wikipedia.org/wiki/SMART_criteria
    - title: Writing user stories (GOV.UK Service Manual)
      url: https://www.gov.uk/service-manual/agile-delivery/writing-user-stories
---

A requirement is verifiable when two people who do not talk to each other can run the same check and reach the same answer. It takes a subject, an obligation, a measurable result and the measurement conditions.

## The sentence pattern

Condition + subject + "shall" + action + value + tolerance or conditions.

"In normal operation, the pump shall deliver at least 30 m³/h, measured at the outlet over one hour."

One sentence carries one requirement. Prefer a positive statement in the active voice. Say what is expected, not how to achieve it.

## Shall, should, may

| English     | French                     | Meaning                                  |
| ----------- | -------------------------- | ---------------------------------------- |
| shall, must | doit, ne doit pas          | obligation, checked at acceptance        |
| should      | il est recommandé, devrait | recommendation, a departure is justified |
| may         | peut                       | option                                   |

RFC 2119 gives MUST and SHALL the same meaning. NASA's guide keeps "shall" for requirements, "will" for facts and "should" for goals. Choose "shall" or "must", use only that one, and define it at the top of the document. In French, the future tense ("le prestataire fournira") is common but reads like an announcement: write "doit".

## The nine qualities of ISO/IEC/IEEE 29148

A requirement is necessary, appropriate (at the right level of detail), unambiguous, complete, singular, feasible, verifiable, correct and conforming to the writing template. Six can be judged by reading it; necessary, feasible and correct take knowledge of the project.

## SMART suits objectives

SMART (specific, measurable, assignable or achievable, realistic, time-bound) comes from a 1981 article by George T. Doran on management objectives. It serves for the objectives of a BRD or a PRD. For a technical requirement, the qualities above are more precise.

## Acceptance criteria

They say when the requirement is met. Two forms: a list ("it's done when…") or a "given, when, then" scenario:

"Given an agent with no network, when they record an incident, then the incident is kept on the device and sent within 5 minutes of the network coming back."

Four ways to check: test, demonstration, inspection, analysis. Choose one per requirement.

## In a requirements document

- Before: "The system must be fast and reliable."
- After: "95% of searches shall complete within 2 seconds, with 200 simultaneous users, measured over 7 days."

If the value is unknown, write an estimate, mark it "to be confirmed", and name an owner and a date. The values given here are examples.
