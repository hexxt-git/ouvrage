---
title: Structure of a BRD
summary: What a business requirements document must contain, how it differs from a specification, and the questions to ask.
topics: [BRD, business requirements, business need, process, stakeholders, BRS, ISO 29148]
kinds: [brd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ISO/IEC/IEEE 29148:2018, contents and preview
      url: https://cdn.standards.iteh.ai/samples/72089/62bb2ea1ef8b4f33a80d984f826267c1/ISO-IEC-IEEE-29148-2018.pdf
    - title: Business requirements (Wikipedia)
      url: https://en.wikipedia.org/wiki/Business_requirements
---

A BRD (business requirements document) describes what the organisation wants to change and why, before any solution is chosen. It is written for those who pay and those whose work will change. The how belongs in the SRS or the FRD.

## The parts, in order

ISO/IEC/IEEE 29148:2018 devotes its section 9.3 to the contents of a business requirements specification. The headings below draw on it and can be adapted.

| Part                          | What it holds                                    | Question to ask                        |
| ----------------------------- | ------------------------------------------------ | -------------------------------------- |
| Purpose and scope             | the change wanted, the departments concerned     | What is different on Monday morning?   |
| Stakeholders                  | who decides, who uses, who is affected           | Who can block the project?             |
| Environment                   | market, rules, outside constraints               | Which law or customer imposes it?      |
| Mission, goals and objectives | measurable objectives                            | What is the value today, and tomorrow? |
| Model and processes           | current and target processes                     | Where is time or money lost?           |
| Information                   | data used, sources, owners                       | Which figure cannot be trusted?        |
| Rules and policies            | business rules, thresholds, delegations          | Who may make an exception?             |
| Constraints                   | budget, deadline, organisation, existing systems | What cannot be touched?                |
| Business requirements         | numbered requirements, priorities                | What is lost if it is not met?         |
| Costs, benefits, risks        | order of magnitude, assumptions                  | When does the project pay for itself?  |

## Tell the need from the solution

"We need a mobile app" is a solution. "Agents must be able to record a delivery on the spot, in under two minutes" is a business requirement. Many BRDs in fact describe software features: the need that justifies them still has to be found.

A simple test: if the requirement is still true when the software is replaced by paper, it is a business one.

## Describe today and the target

Draw the current process with its volumes (how many files, how many days), then the target process. The gap between the two yields most of the requirements and the basis for measurable objectives.

## In a requirements document

- Give every requirement a stable identifier (BR-01, BR-02): the SRS, the FRD and the tests will refer to it.
- Have each business rule confirmed by the person who applies it.
- Name a single decision-maker for the scope.
- Often forgotten: change management, data migration, exceptional cases, the effect on other departments, the indicator measured before the project.
