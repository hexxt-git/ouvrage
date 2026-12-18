---
title: Contenu d'un cahier des charges informatique
summary: Les rubriques à couvrir pour un projet logiciel en Algérie, dont la sécurité, la recette, la garantie et la maintenance.
topics:
    [
        cahier des charges informatique,
        recette,
        tests,
        garantie,
        maintenance,
        sécurité,
        exigences non fonctionnelles,
        livrables,
    ]
kinds: [cdc, tdr, brd, srs]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ANSSI (France), Externalisation et sécurité des systèmes d'information, guide de 2010
      url: https://messervices.cyber.gouv.fr/documents-guides/2010-12-03_Guide_externalisation.pdf
    - title: W3C, Web Content Accessibility Guidelines (WCAG) 2.2
      url: https://www.w3.org/TR/WCAG22/
    - title: Loi n° 18-07 du 10 juin 2018, articles 12 à 14, 38 et 39 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
---

Un bon cahier des charges informatique dit ce que le système doit faire, à quel niveau de qualité, comment on le vérifie et ce qui se passe après la livraison. Les oublis les plus coûteux portent sur la reprise des données, la recette et la maintenance. Cette fiche est une liste de travail fondée sur la pratique, pas un modèle imposé par un texte.

## Les rubriques

1. Contexte, objectifs mesurables et périmètre, avec ce qui est exclu.
2. Utilisateurs, volumes et langues.
3. Exigences fonctionnelles, numérotées et classées par priorité.
4. Données : sources, reprise, qualité, durée de conservation.
5. Interfaces avec les autres systèmes, et leur responsable.
6. Exigences de qualité : performance, disponibilité, sécurité, accessibilité.
7. Hébergement et conformité.
8. Livrables, planning, recette, formation.
9. Garantie, maintenance, réversibilité.

## Sécurité du développement

Le guide de l'ANSSI, l'agence française, recommande entre autres de contrôler les entrées, de limiter les droits au nécessaire, de ne jamais écrire un mot de passe dans le code, de tenir les composants à jour et de s'appuyer sur l'OWASP pour le web. Il prévoit une revue de code dans la recette, les corrections restant à la charge du prestataire.

## Tests et recette

- Une exigence = au moins un critère d'acceptation observable.
- Dire qui fournit les jeux de données. Sans anonymisation, des données réelles en test restent des données personnelles.
- Séparer la recette en usine, la recette chez le client et une période probatoire.
- Définir les gravités (bloquante, majeure, mineure) et le seuil qui permet d'accepter.
- Tester la restauration d'une sauvegarde, la charge et les droits d'accès.

## Garantie et maintenance

- **Corrective** : défauts, avec des délais par gravité.
- **De sécurité** : correctifs des composants, avec un délai maximal pour une faille critique.
- **Évolutive** : nouvelles demandes, avec un prix à l'unité ou un forfait de jours.

Fixer la durée de la garantie, son point de départ, et la date où la maintenance payante commence.

## Les oublis fréquents

- La formalité auprès de l'ANPDP (autorité de protection des données) avant la mise en service.
- La propriété du code et des maquettes.
- Les versions en arabe des PDF, courriels et messages d'erreur.
- Le débit réel des sites éloignés et le fonctionnement hors connexion.
- Le coût annuel des licences, de l'hébergement et des SMS.
- La personne du client qui valide, et son délai de réponse.
