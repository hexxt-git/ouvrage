---
title: Niveaux de service
summary: Comment fixer des niveaux de service mesurables (disponibilité, délais de réponse et de rétablissement) et ce que chaque taux autorise.
topics: [SLA, SLO, niveau de service, disponibilité, temps de rétablissement, maintenance, support]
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

Un niveau de service réunit trois choses : un indicateur que l'on mesure, une valeur à tenir et une conséquence si elle ne l'est pas. Sans conséquence, c'est un objectif (SLO) ; avec une conséquence prévue au contrat, c'est un engagement (SLA).

## Ce qu'un taux de disponibilité autorise

Arrêt permis si l'on compte 24 h sur 24 :

| Taux    | Par mois de 30 jours | Par an     |
| ------- | -------------------- | ---------- |
| 99 %    | 7 h 12 min           | 3,65 jours |
| 99,5 %  | 3 h 36 min           | 1,83 jour  |
| 99,9 %  | 43 min               | 8 h 46 min |
| 99,95 % | 22 min               | 4 h 23 min |
| 99,99 % | 4 min 19 s           | 53 min     |

Chaque « neuf » supplémentaire coûte plus cher. Viser 100 % n'est pas réaliste. Un service utilisé aux heures de bureau peut se mesurer sur ces heures seulement : l'écrire.

## Les indicateurs utiles

- Disponibilité : part du temps, ou part des demandes servies correctement.
- Temps de réponse : à un percentile (95 % des demandes en moins de 2 s), car une moyenne cache les cas lents.
- Délai de prise en charge, puis délai de rétablissement, par gravité d'incident.
- Perte de données maximale et délai de reprise après sinistre.
- Pour un service sur site : délai d'intervention, stock de pièces, taux de résolution au premier passage.

Cinq indicateurs bien suivis valent mieux que vingt.

## Classer les incidents

| Gravité  | Définition                               | Prise en charge | Rétablissement   |
| -------- | ---------------------------------------- | --------------- | ---------------- |
| Critique | service arrêté pour tous                 | 30 min          | 4 h              |
| Majeure  | fonction importante arrêtée              | 2 h             | 1 jour ouvré     |
| Mineure  | gêne, avec une solution de contournement | 1 jour ouvré    | version suivante |

Ces valeurs sont des exemples. Préciser qui fixe la gravité, et ce qui se passe en cas de désaccord.

## Ce que la mesure doit préciser

La période (mois civil), les heures couvertes, le point de mesure, l'outil et qui le gère, les exclusions (maintenance annoncée, coupure d'électricité ou de réseau chez le client, force majeure), et le rapport mensuel.

## Dans un cahier des charges

- Partir de ce que l'arrêt coûte à l'activité, non de ce que le prestataire affiche.
- Tenir compte du week-end algérien, vendredi et samedi : un support « du lundi au vendredi » laisse le dimanche sans réponse.
- Lier les écarts à des pénalités proportionnées et plafonnées, et prévoir une résiliation après manquements répétés.
- Souvent oubliés : la maintenance planifiée, les dépendances à l'opérateur de télécommunications, l'accès de l'acheteur aux mesures, les niveaux de service pendant la période de démarrage.
