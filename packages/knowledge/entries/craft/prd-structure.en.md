---
title: Structure of a PRD
summary: What a product requirements document must contain, in what order, and the questions that fill it.
topics: [PRD, product requirements document, user story, success metrics, scope, acceptance criteria]
kinds: [prd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: What is a product requirements document (Atlassian)
      url: https://www.atlassian.com/agile/product-management/requirements
    - title: Writing user stories (GOV.UK Service Manual)
      url: https://www.gov.uk/service-manual/agile-delivery/writing-user-stories
---

A PRD (product requirements document) explains why a product or feature should exist, for whom, what it must do and how we will know it worked. It aligns product, design and engineering. It does not fix the architecture and is not a contract.

## The parts, in order

| Part                         | What it holds                                   | Question to ask                               |
| ---------------------------- | ----------------------------------------------- | --------------------------------------------- |
| Header                       | owner, team, status, version                    | Who decides?                                  |
| Problem and background       | the current situation, the evidence             | How do we know this problem exists?           |
| Goals and metrics            | two or three results with figures               | Which number must move, by how much, by when? |
| Users                        | profiles, situations of use                     | Who uses it most, who suffers from it?        |
| Stories and requirements     | stories by priority, acceptance criteria        | What can we not launch without?               |
| Flows and mock-ups           | links to the design                             | What does the user see first?                 |
| Quality requirements         | performance, security, accessibility, languages | On which devices and networks?                |
| Assumptions and dependencies | what we hold to be true, third parties          | What happens if it is false?                  |
| Out of scope                 | what will not be done, and why                  | What will someone ask for?                    |
| Open questions               | question, owner, due date                       | What is blocking the next step?               |

## The user story

A story names the actor, what they want and the goal: "As a site manager, I want to report an incident while offline, so that management receives it as soon as the network is back." The goal matters most: if it is hard to write, the feature may not be needed. A few acceptance criteria complete the story and say when it is done.

## What weakens a PRD

- A list of features with no problem and no metric.
- Everything marked high priority.
- A technical solution imposed without a reason ("use this database").
- A document nobody updates once the solution changes.

## In a requirements document for Algeria

Decide and write down: the interface languages and right-to-left reading, the accepted means of payment, behaviour on a slow mobile network, the format of phone numbers and addresses, and who answers for personal data.

If a supplier builds the product, add a cahier des charges or a contract to the PRD: a PRD holds no penalties, no acceptance procedure and no guarantees.
