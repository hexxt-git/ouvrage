---
title: Transferring personal data abroad
summary: The conditions for sending, hosting or opening access to personal data outside Algeria.
topics: [transfer abroad, personal data, ANPDP, foreign cloud, hosting, SaaS]
kinds: [cdc, prd, brd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 18-07 du 10 juin 2018, articles 14, 44, 45 et 67 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: ANPDP frequently asked questions (in Arabic)
      url: https://anpdp.dz/ar/?page_id=3724
---

Transferring personal data out of Algeria requires an authorisation from the ANPDP (Autorité nationale de protection des données à caractère personnel, the data protection authority), and the receiving country must offer sufficient protection. An ordinary online service hosted abroad can be enough to create such a transfer.

## The rule

Article 44 of loi n° 18-07 sets two conditions: the authority's authorisation and a sufficient level of protection in the receiving State. A transfer is forbidden when it may harm public security or the vital interests of the State.

## The derogations

Article 45 lists cases where a transfer remains possible to a country without that protection. They include the person's express consent, performance of a contract with them, saving their life, the public interest, defending a legal claim, judicial assistance, some medical care, an international agreement, or an authorisation from the ANPDP. Their exact reach in a given project should be checked with the authority: a derogation on substance does not by itself say that the prior formality disappears.

## Penalties

A transfer that breaks the law carries one to five years in prison and a fine of 500,000 to 1,000,000 DA (article 67).

## Where transfers hide

- A mailbox, CRM or ticketing tool delivered as SaaS from outside the country.
- Emails or SMS sent through a foreign provider.
- Audience measurement and error tracking tools.
- Artificial intelligence services called through an API.
- Backups replicated to another region.
- Remote maintenance from abroad, if the technician sees the data. The law does not name this case: ask the ANPDP.

## In a requirements document

- Have the supplier list every place of storage, backup and access, and its subcontractors.
- Say whether hosting in Algeria is a requirement or a preference.
- If a transfer is accepted: name the data, the country, the recipient and the purpose, and make the authorisation a condition to start.
- Plan a fallback (local service, anonymisation or pseudonymisation) if the authorisation is refused. The ANPDP's silence at the end of the period means refusal.
- Forbid any new transfer without the client's written agreement.
