---
title: Cybercrime, log retention and penetration tests
summary: Computer offences, how long to keep connection data, and the written agreement needed before a penetration test.
topics: [cybercrime, loi 09-04, logs, log retention, penetration test, pentest, traffic data, criminal code]
kinds: [cdc, tdr, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 09-04 du 5 août 2009, prévention et lutte contre les infractions liées aux TIC (JO n° 47 de 2009)
      url: https://www.joradp.dz/FTP/jo-francais/2009/F2009047.pdf
    - title: Loi n° 04-15 du 10 novembre 2004, code pénal, atteintes aux systèmes de traitement automatisé de données (JO n° 71 de 2004)
      url: https://www.joradp.dz/FTP/jo-francais/2004/F2004071.pdf
    - title: Loi n° 24-06 du 28 avril 2024 modifiant le code pénal (JO n° 30 de 2024)
      url: https://www.joradp.dz/FTP/jo-francais/2024/F2024030.pdf
---

A service provider must keep for one year the data that identifies users and their communications, and help the authorities on request. Entering a system without right is an offence, so a penetration test is always done with prior written agreement.

## Keeping traffic data

Loi n° 09-04 addresses service providers. Its definition covers those who enable communication, and also entities that process or store data on behalf of those services or their users. They must:

- assist the authorities in charge of investigations (article 10);
- keep identification and traffic data for one year (article 11).

A failure that hinders an investigation carries six months to five years in prison and a fine of 50,000 to 500,000 DA. Whether a company's internal application falls within the definition is a question for a lawyer.

## Offences in the criminal code

Penalties set by loi n° 24-06 of 2024:

| Act                                                   | Prison              | Fine                    |
| ----------------------------------------------------- | ------------------- | ----------------------- |
| Fraudulent access or staying in a system (394 bis)    | 6 months to 2 years | 60,000 to 200,000 DA    |
| Same act, with impairment of the system's operation   | 1 to 3 years        | 100,000 to 300,000 DA   |
| Fraudulent entry or alteration of data (394 ter)      | 1 to 3 years        | 500,000 to 2,000,000 DA |
| Acts against defence or a public body (394 quinquies) | 2 to 10 years       | 700,000 to 2,000,000 DA |

Attempted access is covered too. The fine for a legal person can reach five times the maximum (article 394 sexies).

## In a requirements document

For logs:

- the events recorded: sign-ins, failures, administration actions, exports, changes of rights;
- at least one year for connection data if the service is concerned;
- the reference clock, protection against alteration, and who can read them;
- a maximum time, because these logs are personal data as well.

For a penetration test:

- an authorisation signed by the owner of the system, and by the host if the system is hosted;
- the scope, dates, source addresses, forbidden actions and an emergency contact;
- what happens to data seen or copied;
- a new test after the fixes.
