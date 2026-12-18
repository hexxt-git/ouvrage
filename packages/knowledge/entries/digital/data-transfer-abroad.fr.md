---
title: Transférer des données personnelles à l'étranger
summary: Les conditions pour envoyer, héberger ou rendre accessibles hors d'Algérie des données personnelles.
topics: [transfert à l'étranger, données personnelles, ANPDP, cloud étranger, hébergement, SaaS]
kinds: [cdc, prd, brd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 18-07 du 10 juin 2018, articles 14, 44, 45 et 67 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: Questions fréquentes de l'ANPDP (en arabe)
      url: https://anpdp.dz/ar/?page_id=3724
---

Un transfert de données personnelles hors d'Algérie demande une autorisation de l'ANPDP (Autorité nationale de protection des données à caractère personnel), et le pays d'arrivée doit assurer une protection suffisante. Un simple service en ligne hébergé à l'étranger peut suffire à créer ce transfert.

## La règle

L'article 44 de la loi n° 18-07 pose deux conditions : l'autorisation de l'autorité et un niveau de protection suffisant dans l'État destinataire. Le transfert est interdit lorsqu'il peut porter atteinte à la sécurité publique ou aux intérêts vitaux de l'État.

## Les dérogations

L'article 45 prévoit des cas où le transfert reste possible vers un pays qui n'assure pas cette protection. Ils comprennent notamment le consentement exprès de la personne, l'exécution d'un contrat avec elle, la sauvegarde de sa vie, l'intérêt public, la défense d'un droit en justice, l'entraide judiciaire, certains soins médicaux, un accord international, ou une autorisation de l'ANPDP. Leur portée exacte dans un projet donné est à vérifier avec l'autorité : une dérogation de fond ne dit pas à elle seule que la formalité préalable disparaît.

## Les sanctions

Un transfert en violation de la loi est puni d'un à cinq ans d'emprisonnement et de 500 000 à 1 000 000 DA d'amende (article 67).

## Où se cachent les transferts

- Une messagerie, un CRM ou un outil de tickets en SaaS hébergé hors du pays.
- L'envoi de courriels ou de SMS par un prestataire étranger.
- Les outils de mesure d'audience et de suivi des erreurs.
- Les services d'intelligence artificielle appelés par API.
- Les sauvegardes répliquées dans une autre région.
- La télémaintenance depuis l'étranger, si l'intervenant voit les données. La loi ne traite pas ce cas nommément : poser la question à l'ANPDP.

## Dans un cahier des charges

- Faire lister au prestataire tous les lieux de stockage, de sauvegarde et d'accès, ainsi que ses sous-traitants.
- Dire si l'hébergement en Algérie est une exigence ou une préférence.
- Si un transfert est accepté : nommer les données, le pays, le destinataire, la finalité, et rendre l'autorisation préalable au démarrage.
- Prévoir une solution de repli (service local, anonymisation ou pseudonymisation) si l'autorisation est refusée. Le silence de l'ANPDP au terme du délai vaut rejet.
- Interdire tout nouveau transfert sans accord écrit du client.
