---
title: Where to host a system and its data
summary: The cases where hosting in Algeria is mandatory, and those where it depends on the data.
topics: [hosting, data location, data residency, sovereignty, data centre, cloud]
kinds: [cdc, prd, brd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Arrêté du 27 juillet 2022, cahiers des charges-types de l'autorisation générale, cloud annex (JO n° 66 de 2022)
      url: https://www.joradp.dz/FTP/jo-francais/2022/F2022066.pdf
    - title: Loi n° 18-05 du 10 mai 2018 relative au commerce électronique, article 8 (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
    - title: Loi n° 26-02 du 17 février 2026, services de confiance et identification électronique, article 27 (JO n° 14 de 2026)
      url: https://www.joradp.dz/FTP/jo-francais/2026/F2026014.pdf
    - title: Règlement de la Banque d'Algérie n° 25-02 du 14 avril 2025, article 4
      url: https://www.bank-of-algeria.dz/stoodroa/2025/05/REG.N%C2%B025-02.FR_.pdf
    - title: Règlement de la Banque d'Algérie n° 24-04 du 13 octobre 2024, article 6 (JO n° 77 de 2024)
      url: https://www.joradp.dz/FTP/jo-francais/2024/F2024077.pdf
    - title: Décrets présidentiels n° 26-359 et suivants de novembre 2026 (JO n° 81 de 2026)
      url: https://www.joradp.dz/FTP/jo-francais/2026/F2026081.pdf
---

The texts consulted do not set one general duty to host all data in Algeria. The duty comes from the sector or the service: e-commerce, authorised cloud, payment services, digital banking, trust services. Elsewhere, it is personal or classified data that narrows the choice.

## Cases where hosting in Algeria is imposed

| Activity                                                            | What must be in Algeria                                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| E-commerce site                                                     | The site, with a `.com.dz` name (loi 18-05, article 8)                                                             |
| Cloud provider authorised by ARPCE, the post and telecoms regulator | The infrastructure and the customers' data (standard specifications, article 21)                                   |
| Payment service provider                                            | The payment platform and its redundancies (règlement 25-02, article 4)                                             |
| Digital bank                                                        | The operating platform and its redundancies (règlement 24-04, article 6)                                           |
| Trust service provider                                              | The data it collects. A transfer out of the country stays possible as part of its activity (loi 26-02, article 27) |

## Other cases

- Personal data: hosting abroad is a transfer, subject to authorisation by the ANPDP (Autorité nationale de protection des données à caractère personnel, the data protection authority).
- Classified documents: specific rules apply, to be settled with the authority that classified the document.
- Public bodies: check the instructions of the sector and of the Haut-commissariat à la numérisation (High Commission for Digitalisation).

## Hosting for the public sector

A presidential decree of 15 November 2026 created a national agency for the development of data centres. It runs the centres entrusted to it and may supply commercial cloud, with priority to the public sector. Its actual offer should be checked, as the text is very recent.

## In a requirements document

- Write where production, disaster recovery, backups and test environments are. The word "hosting" alone does not cover backups.
- Ask for a copy of the cloud provider's ARPCE authorisation and check that it is valid.
- Require a distance or a separate site between production and recovery.
- Ask for the data centre's availability level, with evidence.
- Provide for the return and then the deletion of data at the end of the contract.
- Forbid moving the data without written agreement.
