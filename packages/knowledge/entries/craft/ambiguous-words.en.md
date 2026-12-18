---
title: Ambiguous words to avoid
summary: The English and French words that make a requirement impossible to check, and what to write instead.
topics: [ambiguity, vague words, weasel words, writing, etc., and/or, clarity]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
    - title: Décret exécutif n° 21-219 du 20 mai 2021, CCAG travaux (Journal officiel n° 50 de 2021)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2021/F2021050.pdf
---

Avoid a word when two honest readers can give it two meanings, or when no check can tell whether it was met. The English list builds on NASA's checklist; the French one is its practical equivalent.

## Qualities with no measure

| Avoid                             | In French                       | Write                               |
| --------------------------------- | ------------------------------- | ----------------------------------- |
| fast, quickly                     | rapide, performant              | a maximum time and a load           |
| user-friendly, easy               | convivial, ergonomique, facile  | a task, a time, a success rate      |
| robust, reliable, safe            | robuste, fiable, sûr            | an availability, a test, a standard |
| appropriate, adequate, sufficient | adapté, approprié, suffisant    | the criterion used to judge         |
| state of the art, high quality    | moderne, de qualité             | a standard or a characteristic      |
| light-weight, large, small        | léger, grand, important         | a dimension and a tolerance         |
| optimize, maximize, minimize      | optimiser, maximiser, minimiser | a target value                      |

## Open doors

- "etc.", "including", "such as", "but not limited to": is the list closed? Write "consists only of", or give the rule that completes it.
- "and/or": write "either one, or both".
- "if possible", "as appropriate", "when required", "if necessary" (si possible, le cas échéant): say who decides and by what criterion.
- "to be determined": give an estimate, an owner and a date.

## Time and quantities

- "as soon as possible", "promptly", "without delay" (dans les meilleurs délais): give a number of hours or days.
- "days": calendar or working days? The CCAG travaux (general clauses for public works) counts a period set in days as calendar days, starting the day after the act that triggers it (article 32).
- "about", "up to", "at least": give both limits.
- "monthly": state the date.
- "regularly", "periodically": give the frequency.

## Sentences with nobody in charge

- The passive ("data will be backed up") hides who must act. Name the party.
- "It", "they", "the latter": repeat the noun.
- "The parties shall agree": say what applies if they do not.
- "In accordance with applicable standards": name the standard and its edition.

## In a requirements document

Reread with three questions: who must do it, how is it checked, what happens otherwise? Then search the text for each word above. A vague word is acceptable in the background or the general aims, never in a requirement, a scoring criterion or a ground for penalty.

Finally, keep one word per idea: switching between "supplier", "contractor" and "provider" suggests three different people.
