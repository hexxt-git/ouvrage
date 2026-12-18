---
title: Structure d'un PRD
summary: Ce qu'un PRD (document de définition du produit) doit contenir, dans quel ordre, et les questions qui le remplissent.
topics: [PRD, produit, user story, récit utilisateur, mesures de succès, périmètre]
kinds: [prd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: What is a product requirements document (Atlassian)
      url: https://www.atlassian.com/agile/product-management/requirements
    - title: Writing user stories (GOV.UK Service Manual)
      url: https://www.gov.uk/service-manual/agile-delivery/writing-user-stories
---

Un PRD (product requirements document) explique pourquoi un produit ou une fonction doit exister, pour qui, ce qu'il doit faire et comment on saura qu'il a réussi. Il aligne l'équipe produit, le design et les développeurs. Il ne fixe pas l'architecture et ne remplace pas un contrat.

## Les parties, dans l'ordre

| Partie                    | Ce qu'elle contient                                 | Question à poser                                      |
| ------------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| En-tête                   | responsable, équipe, état, version                  | Qui décide ?                                          |
| Problème et contexte      | la situation actuelle, les preuves                  | Comment sait-on que ce problème existe ?              |
| Objectifs et mesures      | deux ou trois résultats chiffrés                    | Quel chiffre doit bouger, de combien, quand ?         |
| Utilisateurs              | profils, situations d'usage                         | Qui l'utilise le plus, qui en souffre ?               |
| Récits et exigences       | récits classés par priorité, critères d'acceptation | Sans quoi ne peut-on pas lancer ?                     |
| Parcours et maquettes     | liens vers le design                                | Quelle est la première chose que voit l'utilisateur ? |
| Exigences de qualité      | performance, sécurité, accessibilité, langues       | Sur quels appareils et quels réseaux ?                |
| Hypothèses et dépendances | ce qu'on tient pour vrai, les tiers                 | Que se passe-t-il si c'est faux ?                     |
| Hors périmètre            | ce qu'on ne fera pas, et pourquoi                   | Qu'est-ce que quelqu'un va réclamer ?                 |
| Questions ouvertes        | question, responsable, échéance                     | Qu'est-ce qui bloque la suite ?                       |

## Le récit utilisateur

Un récit nomme l'acteur, ce qu'il veut et le but : « En tant que chef de chantier, je veux signaler un incident hors connexion, afin que la direction le reçoive dès le retour du réseau. » Le but compte le plus : s'il est difficile à écrire, la fonction est peut-être inutile. Quelques critères d'acceptation complètent le récit et disent quand il est terminé.

## Ce qui affaiblit un PRD

- Une liste de fonctions sans problème ni mesure.
- Tout en priorité haute.
- Une solution technique imposée sans raison (« utiliser telle base de données »).
- Un document qui n'est plus mis à jour quand la solution change.

## Dans un PRD destiné à l'Algérie

Décider et écrire : les langues de l'interface et le sens de lecture de droite à gauche, les moyens de paiement acceptés, le comportement sur un réseau mobile lent, le format des numéros de téléphone et des adresses, et la personne qui répond des données personnelles.

Si le produit est réalisé par un prestataire, joindre au PRD un cahier des charges ou un contrat : le PRD ne contient ni pénalités, ni réception, ni garanties.
