---
title: Externalisation, niveaux de service et réversibilité
summary: Les clauses à prévoir quand un prestataire héberge, exploite ou maintient un système, et comment en sortir.
topics:
    [
        infogérance,
        externalisation,
        SLA,
        niveau de service,
        réversibilité,
        sous-traitance,
        plan d'assurance sécurité,
        pénalités,
    ]
kinds: [cdc, tdr, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: ANSSI (France), Externalisation et sécurité des systèmes d'information, guide de 2010
      url: https://messervices.cyber.gouv.fr/documents-guides/2010-12-03_Guide_externalisation.pdf
    - title: Loi n° 18-07 du 10 juin 2018, article 39 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: Décret présidentiel n° 26-07 du 7 janvier 2026, article 5 (JO n° 4 de 2026)
      url: https://www.joradp.dz/FTP/jo-francais/2026/F2026004.pdf
    - title: Arrêté du 27 juillet 2022, cahier des charges-type cloud, article 21 (JO n° 66 de 2022)
      url: https://www.joradp.dz/FTP/jo-francais/2022/F2022066.pdf
---

Un contrat d'exploitation se juge sur trois points : des niveaux de service mesurables, une sécurité décrite par écrit et une sortie préparée dès le début. Le guide de l'ANSSI, l'agence française de cybersécurité, donne une bonne trame. Il n'a pas de valeur juridique en Algérie : les obligations viennent des textes algériens.

## Obligations algériennes

- Le sous-traitant de données personnelles est lié par un contrat écrit et n'agit que sur instruction (loi 18-07, article 39).
- Un organisme public insère des clauses de sécurité et de confidentialité dans ses contrats (décret 26-07, article 5).
- Un fournisseur de cloud autorisé restitue puis efface les données en cas de cessation ou de retrait (cahier des charges-type, article 21).

## Niveaux de service

Définir pour chacun l'indicateur, la mesure, la période et la pénalité :

- taux de disponibilité, en distinguant heures ouvrées et non ouvrées ;
- durée maximale d'une interruption ;
- temps de réponse des écrans principaux ;
- délai d'intervention et délai de rétablissement, par gravité ;
- délai de reprise et perte de données admise après un sinistre.

Dire qui mesure, avec quel outil, et si les arrêts planifiés sont exclus.

## Plan d'assurance sécurité

Le candidat décrit dans son offre comment il répondra aux exigences : organisation, accès, sauvegardes, incidents, sous-traitants, contrôles. Le document devient contractuel. Le client garde un droit d'audit, dont le périmètre, la fréquence et le préavis sont fixés.

La télémaintenance demande des règles propres : ouverture à la demande, comptes nominatifs, journal, passerelle dédiée.

## Réversibilité

Le client doit pouvoir reprendre le service ou le confier à un autre. Prévoir :

- les cas de déclenchement et le préavis ;
- la liste des éléments remis : données, code, configurations, documentation, comptes, noms de domaine ;
- les formats, ouverts et documentés ;
- l'assistance et la formation du repreneur, avec leur prix connu d'avance ;
- le maintien du niveau de service pendant la transition ;
- la suppression des données, avec attestation.

## Dans un cahier des charges

- Demander un plan de réversibilité dans les premiers mois, puis un essai d'export chaque année.
- Faire chiffrer la réversibilité dans l'offre. Un prix fixé à la sortie se négocie mal.
- Plafonner les pénalités, mais prévoir un seuil de résiliation.
- Exiger l'accord du client avant tout nouveau sous-traitant ou déplacement des données.
