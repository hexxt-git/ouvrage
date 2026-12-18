---
title: Data protection officer, register, log and data breaches
summary: The duties added to loi 18-07 in 2025, and the five-day limit for reporting a data breach.
topics: [DPO, data protection officer, processing register, data breach, notification, audit log, loi 25-11]
kinds: [cdc, brd, srs, frd]
checked: 2026-12-18
confidence: check
sources:
    - title: Loi n° 25-11 du 24 juillet 2025 modifiant et complétant la loi n° 18-07 (JO n° 48 de 2025)
      url: https://www.joradp.dz/FTP/jo-francais/2025/F2025048.pdf
    - title: Loi n° 18-07 du 10 juin 2018, articles 38, 39, 43 et 65 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: DLA Piper, Data protection laws of the world, Algeria
      url: https://www.dlapiperdataprotection.com/index.html?c=DZ&t=law
---

Loi n° 25-11 of 24 July 2025 requires the controller to appoint a data protection officer, keep a register and log automated operations. It also sets five days for reporting a breach to the ANPDP (Autorité nationale de protection des données à caractère personnel, the data protection authority). The exact scope of that limit is uncertain, see below.

## Data protection officer

The controller appoints an officer, whom several entities may share, and sends the contact details to the ANPDP (article 41 bis). The officer's tasks are set out in article 41 bis 1.

## Register and log

- A register of processing, on paper or electronic, kept by the controller and by the processor (article 41 bis 2).
- A log of automated operations: collection, consultation, modification, disclosure, deletion. It gives the reason, the date and time and, where possible, the identity of the user and the recipients (article 41 bis 3).

## Data breach: five days

Article 45 bis 8 asks for the breach to be notified to the ANPDP within five days. The processor warns the controller as soon as it knows. Individuals are told if the risk is high (article 45 bis 10).

**To be checked.** Articles 45 bis and following sit in a title about processing for the prevention and prosecution of offences. On a reading of the text, whether they reach an ordinary company is debatable, while DLA Piper presents the limit as general. For service providers on networks open to the public, article 43 of the 2018 law already requires notice without delay. Plan for five days at most and ask the ANPDP to confirm.

## Impact assessment

The impact assessment (article 45 bis 6) and the prior consultation (45 bis 11) are in the same title, with the same reservation. Planning for them is still good practice when processing carries risk.

## In a requirements document

- Name the officer, or the profile expected, and involve them in validating requirements.
- Describe the log as a functional requirement: events, fields, retention, who reads it, protection against alteration.
- Give the supplier a warning time much shorter than five days, 24 hours for example, and say what the warning contains.
- Ask for an export of the register and the log.
- Plan an incident drill before go-live.
