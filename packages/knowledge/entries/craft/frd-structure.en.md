---
title: Structure of an FRD
summary: How to describe a system's functions in an FRD, which headings to plan and which questions to ask.
topics: [FRD, functional requirements, functional specification, use cases, business rules]
kinds: [frd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: Functional requirement (Wikipedia)
      url: https://en.wikipedia.org/wiki/Functional_requirement
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

An FRD (functional requirements document, or functional specification) describes how a system must behave, function by function: what goes in, what happens, what comes out. It turns the business requirements of the BRD into rules that can be built and tested. No standard fixes its outline.

## The parts, in order

| Part                  | What it holds                        | Question to ask                              |
| --------------------- | ------------------------------------ | -------------------------------------------- |
| Introduction          | purpose, scope, reference documents  | Which BRD does this derive from?             |
| Actors and rights     | roles, permissions                   | Who may view, create, approve, cancel?       |
| Overview              | map of functions, flow diagram       | Where does the work start?                   |
| Functions             | one sheet per function               | What does the system do, step by step?       |
| Business rules        | calculations, checks, thresholds     | What is the exact formula, and the rounding? |
| Data                  | fields, formats, which are mandatory | Which value is refused, with what message?   |
| Screens and printouts | mock-ups, states, printed documents  | What must the signed document show?          |
| Interfaces            | exchanges with other systems         | What if the other system does not answer?    |
| Traceability          | links to the BRD and the tests       | Which business requirement does this serve?  |

## The sheet for one function

1. Identifier and name (FR-12, Approve an order).
2. Actor and starting condition.
3. Normal course, in numbered steps.
4. Variants and errors, with the message shown.
5. Rules applied, data read and changed.
6. Result and acceptance criteria.

Keeping the normal course apart from the exceptions makes gaps visible: a step with no error case is rarely complete.

## Example

Too vague: "The system manages approvals."

Verifiable: "FR-12. When an order exceeds 1,000,000 DZD, the system shall request the finance director's approval before sending it to the supplier. The order stays pending. The requester receives an email at every change of status."

The amount is only an example: the real threshold comes from the company's delegation of signature.

## In a requirements document

- One requirement per sentence, with a subject ("the system", "the administrator") and a verb of obligation.
- Describe the states of a file and the moves allowed between them.
- Do not describe the database or the code, unless a constraint justifies it.
- Often forgotten: cancelling, correcting an approved entry, stand-ins during absence, volumes, the history of changes, printing.
