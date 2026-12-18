---
title: Service levels
summary: How to set measurable service levels (availability, response and recovery times) and what each rate allows.
topics: [SLA, SLO, service level, availability, recovery time, maintenance, support]
kinds: [cdc, prd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Service Level Objectives (Google, Site Reliability Engineering)
      url: https://sre.google/sre-book/service-level-objectives/
    - title: Availability Table (Google, Site Reliability Engineering)
      url: https://sre.google/sre-book/availability-table/
    - title: Décret exécutif n° 09-244 du 22 juillet 2009, horaires de travail (Journal officiel n° 44 de 2009)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2009/F2009044.pdf
---

A service level brings together three things: an indicator that is measured, a value to hold and a consequence if it is not held. With no consequence it is an objective (SLO); with one written in the contract it is an agreement (SLA).

## What an availability rate allows

Downtime allowed when counting 24 hours a day:

| Rate   | Per 30-day month | Per year   |
| ------ | ---------------- | ---------- |
| 99%    | 7 h 12 min       | 3.65 days  |
| 99.5%  | 3 h 36 min       | 1.83 days  |
| 99.9%  | 43 min           | 8 h 46 min |
| 99.95% | 22 min           | 4 h 23 min |
| 99.99% | 4 min 19 s       | 53 min     |

Each extra "nine" costs more. Aiming for 100% is not realistic. A service used in office hours can be measured over those hours only: write it down.

## Useful indicators

- Availability: share of time, or share of requests served correctly.
- Response time: at a percentile (95% of requests in under 2 s), because an average hides the slow cases.
- Time to take charge, then time to restore, by incident severity.
- Maximum data loss and time to recover after a disaster.
- For on-site service: time to arrive, parts in stock, share solved on the first visit.

Five indicators well followed beat twenty.

## Grading incidents

| Severity | Definition                     | Taken in charge | Restored      |
| -------- | ------------------------------ | --------------- | ------------- |
| Critical | service down for everyone      | 30 min          | 4 h           |
| Major    | an important function is down  | 2 h             | 1 working day |
| Minor    | an annoyance with a workaround | 1 working day   | next release  |

These values are examples. State who sets the severity, and what happens if the parties disagree.

## What the measurement must specify

The period (calendar month), the hours covered, where it is measured, the tool and who runs it, the exclusions (announced maintenance, a power or network cut at the customer's site, force majeure), and the monthly report.

## In a requirements document

- Start from what downtime costs the business, not from what the supplier advertises.
- Allow for the Algerian weekend, Friday and Saturday: support "Monday to Friday" leaves Sunday unanswered.
- Tie shortfalls to proportionate, capped penalties, and allow termination after repeated failures.
- Often forgotten: planned maintenance, dependence on the telecom operator, the buyer's access to the measurements, service levels during the start-up period.
