---
title: Structure d'un SRS
summary: Les rubriques d'une spécification des exigences logicielles selon ISO/IEC/IEEE 29148, et les questions qui les remplissent.
topics:
    [SRS, spécification logicielle, exigences logicielles, ISO 29148, interfaces, performance, vérification]
kinds: [srs]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ISO/IEC/IEEE 29148:2018, sommaire et extrait
      url: https://cdn.standards.iteh.ai/samples/72089/62bb2ea1ef8b4f33a80d984f826267c1/ISO-IEC-IEEE-29148-2018.pdf
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

Un SRS (software requirements specification) énonce tout ce qu'un logiciel doit faire et les qualités qu'il doit avoir, assez précisément pour le construire et le tester. La référence est la norme ISO/IEC/IEEE 29148:2018, dont la section 9.6 donne les rubriques. Le texte complet de la norme est payant ; seul son sommaire a été consulté ici.

## Les rubriques de la norme

| Rubrique                          | Question à poser                                                            |
| --------------------------------- | --------------------------------------------------------------------------- |
| But, périmètre                    | Quel logiciel, et qu'est-ce qui n'en fait pas partie ?                      |
| Perspective du produit            | À quels systèmes se raccorde-t-il ?                                         |
| Fonctions du produit              | Quelles sont les grandes fonctions, en une page ?                           |
| Caractéristiques des utilisateurs | Quel niveau, quelle langue, quelle fréquence d'usage ?                      |
| Limites                           | Quelles contraintes matérielles, légales ou d'exploitation ?                |
| Hypothèses et dépendances         | Que doit fournir un tiers, et quand ?                                       |
| Répartition des exigences         | Qu'est-ce qui peut attendre une version suivante ?                          |
| Interfaces externes               | Quels formats, protocoles, codes d'erreur ?                                 |
| Fonctions                         | Quelles entrées, quels traitements, quelles sorties ?                       |
| Facilité d'utilisation            | Quelle tâche, en combien de temps, avec combien d'erreurs ?                 |
| Performance                       | Combien d'utilisateurs simultanés, quel temps de réponse ?                  |
| Base de données logique           | Quelles données, quelles règles d'intégrité, quelle durée de conservation ? |
| Contraintes de conception         | Qu'est-ce qui est imposé, et par qui ?                                      |
| Conformité aux normes             | Quelle norme, quelle édition ?                                              |
| Attributs du système              | Disponibilité, sécurité, maintenabilité, portabilité ?                      |
| Vérification                      | Par essai, inspection, démonstration ou analyse ?                           |
| Informations complémentaires      | Glossaire, modèles, annexes ?                                               |

## SRS, BRD et FRD

Le BRD dit pourquoi et ce que l'organisation veut. Le FRD détaille le comportement des fonctions pour les métiers. Le SRS couvre les fonctions et les qualités, et sert de base aux tests. Les limites varient d'une entreprise à l'autre : écrire en tête du document ce qu'il couvre et à quel document il se rattache.

## La fiche d'une exigence

Identifiant unique, énoncé en une phrase, justification, source (exigence métier, texte de loi), priorité, méthode de vérification, état. Ces champs évitent la plupart des disputes au moment de la recette.

## Dans un SRS

- Écrire les cas d'erreur : réseau coupé, doublon, donnée absente, droits insuffisants.
- Chiffrer la performance avec une charge et des conditions de mesure.
- Décrire chaque interface du côté de celui qui l'appelle et de celui qui répond.
- Souvent oubliés : journalisation, sauvegarde et restauration, reprise des données, export, langues et sens d'écriture, montée de version, fin de vie.
