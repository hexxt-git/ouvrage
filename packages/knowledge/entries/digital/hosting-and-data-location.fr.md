---
title: Où héberger un système et ses données
summary: Les cas où l'hébergement en Algérie est obligatoire, et ceux où il dépend des données traitées.
topics: [hébergement, localisation des données, souveraineté, data center, cloud, territoire national]
kinds: [cdc, prd, brd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Arrêté du 27 juillet 2022, cahiers des charges-types de l'autorisation générale, annexe cloud (JO n° 66 de 2022)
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

Les textes consultés ne posent pas une obligation unique d'héberger toute donnée en Algérie. L'obligation vient du secteur ou du service : commerce électronique, cloud autorisé, services de paiement, banque digitale, services de confiance. Ailleurs, ce sont les données personnelles ou classifiées qui limitent le choix.

## Cas où l'hébergement en Algérie est imposé

| Activité                                  | Ce qui doit être en Algérie                                                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Site de commerce électronique             | Le site, avec un nom en `.com.dz` (loi 18-05, article 8)                                                                    |
| Fournisseur de cloud autorisé par l'ARPCE | L'infrastructure et les données des clients (cahier des charges-type, article 21)                                           |
| Prestataire de services de paiement       | La plate-forme de paiement et ses redondances (règlement 25-02, article 4)                                                  |
| Banque digitale                           | La plate-forme opérationnelle et ses redondances (règlement 24-04, article 6)                                               |
| Prestataire de services de confiance      | Les données qu'il recueille. Un transfert hors du pays reste possible dans le cadre de son activité (loi 26-02, article 27) |

## Les autres cas

- Données personnelles : un hébergement à l'étranger est un transfert, soumis à l'autorisation de l'ANPDP (Autorité nationale de protection des données à caractère personnel).
- Documents classifiés : des règles propres s'appliquent, à voir avec l'autorité qui a classé le document.
- Organismes publics : vérifier les instructions du secteur et du Haut-commissariat à la numérisation.

## Hébergement pour le secteur public

Un décret présidentiel du 15 novembre 2026 a créé une agence nationale de développement des centres de données. Elle exploite les centres qui lui sont confiés et peut fournir du cloud commercial, avec priorité au secteur public. Son offre effective est à vérifier, le texte étant très récent.

## Dans un cahier des charges

- Écrire où se trouvent la production, le secours, les sauvegardes et les environnements de test. Le seul mot « hébergement » ne couvre pas les sauvegardes.
- Demander une copie de l'autorisation ARPCE du fournisseur de cloud et vérifier sa validité.
- Exiger une distance ou un site distinct entre production et secours.
- Demander le niveau de disponibilité du centre de données, preuve à l'appui.
- Prévoir la restitution puis la suppression des données en fin de contrat.
- Interdire le déplacement des données sans accord écrit.
