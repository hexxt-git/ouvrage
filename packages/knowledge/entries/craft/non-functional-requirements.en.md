---
title: Non-functional requirements
summary: The nine product qualities of ISO/IEC 25010:2023, and how to write a measurable requirement for each.
topics:
    [
        non-functional requirements,
        NFR,
        ISO 25010,
        software quality,
        performance,
        security,
        availability,
        accessibility,
    ]
kinds: [cdc, prd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: ISO/IEC 25010:2023, foreword and preview
      url: https://cdn.standards.iteh.ai/samples/78176/13ff8ea97048443f99318920757df124/ISO-IEC-25010-2023.pdf
    - title: ISO 25010 and ISO 9126 (Johner Institute)
      url: https://blog.johner-institute.com/iec-62304-medical-software/iso-25010-and-iso-9126/
    - title: Update on ISO 25010, version 2023 (arc42)
      url: https://quality.arc42.org/articles/iso-25010-update-2023
---

A non-functional requirement says how the product must behave, not what it does: fast, without failure, securely. ISO/IEC 25010:2023 gives nine characteristics that serve as a checklist. It provides the categories, not the values.

## The nine characteristics

| Characteristic         | What it covers                                         | Example requirement                                         |
| ---------------------- | ------------------------------------------------------ | ----------------------------------------------------------- |
| Functional suitability | complete, correct, useful functions                    | totals match the test set to the cent                       |
| Performance efficiency | time, resources, capacity                              | 95% of pages load within 3 s, with 500 users                |
| Compatibility          | coexistence, exchange                                  | the export is read without error by the accounting software |
| Interaction capability | learning, error prevention, inclusivity, assistance    | 8 agents out of 10 complete an entry without help           |
| Reliability            | faultlessness, availability, recovery                  | service restored within 4 h, data loss limited to 1 h       |
| Security               | confidentiality, integrity, accountability, resistance | every view of a file is logged                              |
| Maintainability        | modularity, analysis, modification, testing            | a setting changes without a code release                    |
| Flexibility            | adaptation, scaling, installation, replacement         | can be installed on a server hosted in Algeria              |
| Safety                 | operating constraints, risks, fail-safe, warning       | if a sensor fails, the valve closes                         |

The values are examples to replace.

## What changed since 2011

The 2023 edition replaces the 2011 one. It adds safety, renames usability "interaction capability" and portability "flexibility", and adds inclusivity, resistance and scalability. A document that speaks of "the eight characteristics" refers to the old edition: cite the year.

## Write a measurable requirement

Six elements: the situation, the event, the part of the system concerned, the expected response, the measure and the measurement conditions. Choose a percentile over an average, which hides the slow cases.

Not every quality can be at its maximum at once. Keep three to five priorities and say so: more security can cost simplicity, and availability costs money.

## In a requirements document

Useful questions:

- How many users at the peak, and on which day of the year?
- How many hours of downtime can the business bear?
- On which devices, which networks, in which languages?
- Who may see which data, and how long is it kept?
- What happens during a power or internet cut?

Often forgotten: accessibility for disabled people, growth in volumes over five years, test conditions, and who does the measuring.
