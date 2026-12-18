---
title: Structure d'un FRD
summary: Comment décrire les fonctions d'un système dans un FRD, quelles rubriques prévoir et quelles questions poser.
topics: [FRD, spécifications fonctionnelles, cas d'utilisation, règles de gestion, exigence fonctionnelle]
kinds: [frd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: Functional requirement (Wikipedia)
      url: https://en.wikipedia.org/wiki/Functional_requirement
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

Un FRD (functional requirements document, ou spécifications fonctionnelles) décrit le comportement attendu d'un système, fonction par fonction : ce qui entre, ce qui se passe, ce qui sort. Il traduit les exigences métier du BRD en règles que l'on peut construire et tester. Aucune norme ne fixe son plan.

## Les parties, dans l'ordre

| Partie             | Ce qu'elle contient                    | Question à poser                                  |
| ------------------ | -------------------------------------- | ------------------------------------------------- |
| Introduction       | but, périmètre, documents de référence | De quel BRD découle ce document ?                 |
| Acteurs et droits  | rôles, permissions                     | Qui peut voir, créer, valider, annuler ?          |
| Vue d'ensemble     | carte des fonctions, schéma des flux   | Par où commence le travail ?                      |
| Fonctions          | une fiche par fonction                 | Que fait le système, étape par étape ?            |
| Règles de gestion  | calculs, contrôles, seuils             | Quelle est la formule exacte, et l'arrondi ?      |
| Données            | champs, formats, caractère obligatoire | Quelle valeur est refusée, avec quel message ?    |
| Écrans et éditions | maquettes, états, documents imprimés   | Que doit porter le document signé ?               |
| Interfaces         | échanges avec d'autres systèmes        | Que faire si l'autre système ne répond pas ?      |
| Traçabilité        | lien vers le BRD et les tests          | Quelle exigence métier cette fonction sert-elle ? |

## La fiche d'une fonction

1. Identifiant et nom (FR-12, Valider une commande).
2. Acteur et condition de départ.
3. Déroulement normal, en étapes numérotées.
4. Variantes et erreurs, avec le message affiché.
5. Règles appliquées, données lues et modifiées.
6. Résultat et critères d'acceptation.

Séparer le déroulement normal des exceptions rend les trous visibles : une étape sans cas d'erreur est rarement complète.

## Exemple

Trop vague : « Le système gère les validations. »

Vérifiable : « FR-12. Quand le montant d'une commande dépasse 1 000 000 DA, le système doit demander la validation du directeur financier avant l'envoi au fournisseur. La commande reste en attente. Le demandeur reçoit un email à chaque changement d'état. »

Le montant n'est qu'un exemple : le seuil réel vient de la délégation de signature de l'entreprise.

## Dans un FRD

- Une exigence par phrase, avec un sujet (« le système », « l'administrateur ») et un verbe d'obligation.
- Décrire les états d'un dossier et les passages permis entre eux.
- Ne pas décrire la base de données ni le code, sauf contrainte justifiée.
- Souvent oubliés : l'annulation, la correction d'une saisie validée, les délégations en cas d'absence, les volumes, l'historique des modifications, l'impression.
