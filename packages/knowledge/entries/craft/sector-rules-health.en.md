---
title: Rules for a health project
summary: The laws a health project meets in Algeria, from the medical record to patient data and medical devices.
topics: [health, hospital, electronic medical record, medical secrecy, medical device, health data, law 18-11]
kinds: []
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 18-11 du 2 juillet 2018 relative à la santé (Journal officiel n° 46 de 2018)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2018/F2018046.pdf
    - title: Loi n° 18-07 sur la protection des données personnelles (Journal officiel n° 34 de 2018)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2018/F2018034.pdf
    - title: Loi n° 25-11 du 24 juillet 2025 modifiant la loi n° 18-07 (Journal officiel n° 48 de 2025)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2025/F2025048.pdf
    - title: Généralisation du dossier médical électronique, réunion de septembre 2026 (APS)
      url: https://www.aps.dz/fr/algerie/sante-et-environnement/mtsp0upk-ait-messaoudene-preside-une-rencontre-sur-la-generalisation-de-la-numerisation-et-du-dossier-medical-electronique-dans-les-etablissements-de-sante
---

A health project answers to two main laws: law n° 18-11 on health, and law n° 18-07 on personal data, amended in 2025. The first governs care, the patient's record and products; the second, the use of the patient's data.

## The patient's record

Law n° 18-11 provides for a single medical record at national level (article 26). Establishments keep a single computerised record and protect its confidentiality and archives (article 292). Medical secrecy binds those who have access to it.

The Ministry of Health is pushing the electronic record across establishments. Before specifying hospital software, ask the ministry which solutions, formats and identifiers are imposed.

## Health data

They are sensitive data. Law n° 18-07 forbids processing them, except for listed exceptions and with authorisation (article 18). Plan for:

- a request to the national authority, which decides within two months, extendable once; silence means refusal (article 20);
- a contract with any subcontractor who has access to the data (article 39);
- an authorisation before any transfer abroad (article 44), which also concerns foreign hosting or a foreign online tool;
- since 2025, a data protection officer and records of processing.

## Medicines and medical devices

A pharmaceutical product or medical device must be registered or approved (homologation) before it is marketed (article 230 of law n° 18-11). Software that helps with diagnosis or controls a device may raise the question: put it to the Agence nationale des produits pharmaceutiques (national agency for pharmaceutical products) before writing it into the schedule.

## In a requirements document

- Describe who sees what: doctor, nurse, reception, billing, administrator. Plan emergency access, with a trace.
- Require a log of views of the record, not only of changes.
- Plan a paper fallback for outages, and the later data entry.
- For equipment: approval, training, maintenance, calibration, parts, backup power.
- Ask the ministry or the establishment for the archiving period that applies; it is not given here.
- Often forgotten: identifying patients without papers, people with the same name, minors, Arabic and French on prescriptions and labels.
