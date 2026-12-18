---
title: Rédiger une exigence vérifiable
summary: Comment écrire une exigence que l'on peut contrôler, avec les bons verbes, un seuil et des critères d'acceptation.
topics: [exigence, ISO 29148, RFC 2119, SMART, doit, critères d'acceptation, vérification]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
    - title: RFC 2119, Key words for use in RFCs to Indicate Requirement Levels
      url: https://www.rfc-editor.org/rfc/rfc2119.txt
    - title: ImReq, article qui résume les neuf caractéristiques d'ISO/IEC/IEEE 29148:2018
      url: https://arxiv.org/pdf/2611.36969
    - title: SMART criteria (Wikipedia)
      url: https://en.wikipedia.org/wiki/SMART_criteria
    - title: Writing user stories (GOV.UK Service Manual)
      url: https://www.gov.uk/service-manual/agile-delivery/writing-user-stories
---

Une exigence est vérifiable quand deux personnes qui ne se parlent pas peuvent faire le même contrôle et arriver à la même réponse. Il faut un sujet, une obligation, un résultat mesurable et les conditions de la mesure.

## Le modèle de phrase

Condition + sujet + « doit » + action + valeur + tolérance ou conditions.

« En régime normal, la pompe doit débiter au moins 30 m³/h, mesurés au refoulement pendant une heure. »

Une phrase porte une seule exigence. Préférer une tournure affirmative, à la voix active. Dire ce qui est attendu, et non comment le réaliser.

## Doit, devrait, peut

| Français                   | Anglais     | Sens                                 |
| -------------------------- | ----------- | ------------------------------------ |
| doit, ne doit pas          | shall, must | obligation, contrôlée à la réception |
| il est recommandé, devrait | should      | recommandation, un écart se justifie |
| peut                       | may         | faculté                              |

La RFC 2119 donne le même sens à MUST et SHALL. Les guides de la NASA réservent « shall » aux exigences, « will » aux faits et « should » aux buts. En français, le futur (« le prestataire fournira ») est courant mais se confond avec une simple annonce : écrire « doit », et le dire en tête du document.

## Les neuf qualités d'ISO/IEC/IEEE 29148

Une exigence est nécessaire, appropriée (au bon niveau de détail), non ambiguë, complète, singulière, faisable, vérifiable, correcte et conforme au modèle de rédaction. Six se jugent à la lecture ; nécessaire, faisable et correcte demandent de connaître le projet.

## SMART convient aux objectifs

SMART (spécifique, mesurable, attribuable ou atteignable, réaliste, daté) vient d'un article de George T. Doran de 1981 sur les objectifs de gestion. Il sert pour les objectifs d'un BRD ou d'un PRD. Pour une exigence technique, les qualités ci-dessus sont plus précises.

## Les critères d'acceptation

Ils disent quand l'exigence est satisfaite. Deux formes : une liste (« c'est fait quand… ») ou un scénario « étant donné, quand, alors » :

« Étant donné un agent sans réseau, quand il enregistre un incident, alors l'incident est conservé sur l'appareil et envoyé dans les 5 minutes qui suivent le retour du réseau. »

Quatre méthodes de contrôle : essai, démonstration, inspection, analyse. En choisir une par exigence.

## Dans un cahier des charges

- Avant : « Le système doit être rapide et fiable. »
- Après : « 95 % des recherches doivent aboutir en 2 secondes au plus, avec 200 utilisateurs simultanés, mesurées sur 7 jours. »

Si la valeur est inconnue, écrire une estimation, la marquer « à confirmer », et nommer un responsable et une date. Les valeurs données ici sont des exemples.
