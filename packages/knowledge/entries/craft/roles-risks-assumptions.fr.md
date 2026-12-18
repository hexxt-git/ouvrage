---
title: Rôles, risques et hypothèses
summary: Comment remplir une matrice RACI, tenir un registre des risques et écrire les hypothèses d'un projet.
topics: [RACI, responsabilités, registre des risques, hypothèses, dépendances, gouvernance]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Responsibility assignment matrix (Wikipedia)
      url: https://en.wikipedia.org/wiki/Responsibility_assignment_matrix
    - title: Technical Risk Management, section 6.4 (NASA Systems Engineering Handbook)
      url: https://www.nasa.gov/reference/6-4-technical-risk-management/
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

Trois tableaux courts évitent beaucoup de malentendus : qui fait quoi (RACI), ce qui peut mal tourner (risques) et ce qu'on tient pour vrai sans l'avoir vérifié (hypothèses).

## La matrice RACI

- **R**, réalise : fait le travail. Il en faut au moins un.
- **A**, approuve et répond du résultat : un seul par ligne.
- **C**, consulté : donne un avis avant la décision.
- **I**, informé : est prévenu après.

| Tâche                      | Acheteur | Prestataire | Bureau de contrôle |
| -------------------------- | -------- | ----------- | ------------------ |
| Rédiger les spécifications | A, R     | C           | C                  |
| Réaliser                   | I        | A, R        | I                  |
| Contrôler la conformité    | A        | C           | R                  |
| Prononcer la réception     | A, R     | C           | C                  |

Signes d'alerte : une ligne sans A, deux A, une ligne avec des C partout, une personne qui porte tous les R. Mettre des fonctions, pas des noms. En français, préciser la légende : « responsable » traduit aussi bien R que A.

## Le registre des risques

Un risque se décrit par un scénario, sa probabilité et ses conséquences : « Si le matériel importé est retenu en douane plus de trois semaines, alors le montage commence en été, et le chantier perd un mois. »

| Champ                | Contenu                                                    |
| -------------------- | ---------------------------------------------------------- |
| Énoncé               | si… alors…                                                 |
| Probabilité, gravité | une échelle définie, de 1 à 5                              |
| Parade               | ce qu'on fait avant                                        |
| Plan de secours      | ce qu'on fait si cela arrive, et le seuil qui le déclenche |
| Porteur              | une personne                                               |
| Date de revue        | à chaque réunion de pilotage                               |

Passer en revue quatre familles : technique, coût, délai, et ce qui vient de l'extérieur (réglementation, fournisseurs, devises, climat).

## Hypothèses, contraintes, dépendances

- Hypothèse : tenue pour vraie, à confirmer (« le site a l'eau et l'électricité »). Indiquer qui la confirme et avant quand.
- Contrainte : imposée, non négociable (« travaux interdits pendant la saison touristique »).
- Dépendance : fournie par un tiers (« autorisation de la commune »).

Une hypothèse fausse devient un risque réalisé : écrire ce qui change alors, sur le prix et le délai.

## Dans un cahier des charges

Risques à examiner pour un projet en Algérie : délais d'importation et de transfert en devises, autorisations administratives, disponibilité de l'eau et de l'énergie sur le site, chaleur et vents de sable dans le Sud, changement d'un texte en cours de projet, départ d'une personne clé.

Souvent oublié : dire ce que l'acheteur doit fournir, et à quelle date. Un retard de l'acheteur sur ce point n'est pas imputable au prestataire.
