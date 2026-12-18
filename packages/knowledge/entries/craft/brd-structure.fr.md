---
title: Structure d'un BRD
summary: Ce qu'un BRD (exigences métier) doit contenir, en quoi il diffère d'une spécification, et les questions à poser.
topics: [BRD, exigences métier, besoin métier, processus, parties prenantes, BRS, ISO 29148]
kinds: [brd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: ISO/IEC/IEEE 29148:2018, sommaire et extrait
      url: https://cdn.standards.iteh.ai/samples/72089/62bb2ea1ef8b4f33a80d984f826267c1/ISO-IEC-IEEE-29148-2018.pdf
    - title: Business requirements (Wikipedia)
      url: https://en.wikipedia.org/wiki/Business_requirements
---

Un BRD (business requirements document) décrit ce que l'organisation veut changer et pourquoi, avant tout choix de solution. Il s'adresse à ceux qui financent et à ceux dont le travail va changer. Le comment relève du SRS ou du FRD.

## Les parties, dans l'ordre

La norme ISO/IEC/IEEE 29148:2018 consacre sa section 9.3 au contenu d'une spécification des exigences métier. Les rubriques ci-dessous s'en inspirent et restent adaptables.

| Partie                     | Ce qu'elle contient                         | Question à poser                              |
| -------------------------- | ------------------------------------------- | --------------------------------------------- |
| But et périmètre           | le changement voulu, les services concernés | Qu'est-ce qui change lundi matin ?            |
| Parties prenantes          | qui décide, qui utilise, qui subit          | Qui peut bloquer le projet ?                  |
| Environnement              | marché, règles, contraintes externes        | Quel texte ou quel client l'impose ?          |
| Mission, buts et objectifs | objectifs mesurables                        | Quelle valeur aujourd'hui, laquelle demain ?  |
| Modèle et processus        | processus actuels et cibles                 | Où perd-on du temps ou de l'argent ?          |
| Information                | données utilisées, sources, propriétaires   | Quel chiffre n'est pas fiable ?               |
| Règles et politiques       | règles de gestion, seuils, délégations      | Qui a le droit de déroger ?                   |
| Contraintes                | budget, délai, organisation, existant       | Qu'est-ce qu'on ne peut pas toucher ?         |
| Exigences métier           | exigences numérotées, priorités             | Que perd-on si on ne la satisfait pas ?       |
| Coûts, bénéfices, risques  | ordre de grandeur, hypothèses               | À partir de quand le projet est-il rentable ? |

## Distinguer le besoin de la solution

« Il faut une application mobile » est une solution. « Les agents doivent pouvoir enregistrer une livraison sur place, en moins de deux minutes » est une exigence métier. Beaucoup de BRD décrivent en réalité les fonctions d'un logiciel : il reste alors à retrouver le besoin qui les justifie.

Test simple : si l'exigence reste vraie quand on remplace le logiciel par du papier, elle est métier.

## Décrire l'existant et la cible

Dessiner le processus actuel avec ses volumes (combien de dossiers, combien de jours), puis le processus cible. L'écart entre les deux donne la plupart des exigences et la base des objectifs chiffrés.

## Dans un BRD

- Donner à chaque exigence un identifiant stable (BR-01, BR-02) : le SRS, le FRD et les tests s'y rattacheront.
- Faire valider chaque règle de gestion par la personne qui l'applique.
- Nommer un seul décideur pour le périmètre.
- Souvent oubliés : la conduite du changement, la reprise des données, les cas exceptionnels, l'effet sur les autres services, l'indicateur mesuré avant le projet.
