---
title: Glossaire et traçabilité
summary: Comment définir les termes d'un document et relier chaque exigence à sa source et à son contrôle.
topics: [glossaire, définitions, traçabilité, matrice de traçabilité, identifiant, abréviations]
kinds: []
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Requirements Management, section 6.2 (NASA Systems Engineering Handbook)
      url: https://www.nasa.gov/reference/6-2-requirements-management/
    - title: Appendix D, Requirements Verification Matrix (NASA)
      url: https://www.nasa.gov/reference/appendix-d-requirements-verification-matrix/
    - title: Appendix C, How to Write a Good Requirement (NASA)
      url: https://www.nasa.gov/reference/appendix-c-how-to-write-a-good-requirement/
---

Un glossaire garantit que chaque mot a un seul sens. La traçabilité garantit que chaque exigence a une raison d'être et un contrôle. Les deux tiennent dans deux tableaux, à commencer dès la première page et non à la fin.

## Le glossaire

Y mettre les termes qui changent une obligation (« mise en service », « jour ouvré », « incident majeur »), les abréviations et les mots propres à l'entreprise. Laisser de côté les mots du langage courant.

Une bonne définition :

- tient en une ou deux phrases et ne répète pas le mot défini ;
- ne contient pas d'obligation : « le prestataire doit… » va dans une clause ;
- renvoie au texte de loi quand le terme a un sens légal ;
- donne l'équivalent en arabe ou en anglais si le document existe en deux langues.

Employer ensuite le terme exactement comme il est défini, avec la même majuscule.

## Les identifiants

Numéroter chaque exigence avec un préfixe et un numéro qui ne change plus : `EX-014`. Une exigence supprimée garde son numéro, avec la mention « supprimée ». Ne pas utiliser le numéro de chapitre, qui bouge à chaque révision.

## La matrice de traçabilité

| Identifiant | Exigence                 | Source | Réalisée par   | Contrôle   | État     |
| ----------- | ------------------------ | ------ | -------------- | ---------- | -------- |
| EX-014      | Alerte en moins de 5 min | BR-03  | Module alertes | Essai T-22 | Conforme |

Elle se lit dans les deux sens :

- vers le haut : une exigence sans source est peut-être inutile, ou ajoutée sans accord ;
- vers le bas : un besoin sans exigence a été oublié, une exigence sans contrôle ne sera jamais vérifiée.

Ne faire figurer dans la matrice de contrôle que les obligations (« doit »), pas les recommandations.

## Entre les documents d'un projet

Un projet réunit souvent un BRD, un cahier des charges et des spécifications. La chaîne est : objectif, exigence métier, exigence fonctionnelle ou technique, essai, réception. Quand un document change, la matrice montre lesquels relire.

## Dans un cahier des charges

- Placer le glossaire au début, ou l'annoncer au début s'il est en annexe.
- Dire lequel l'emporte si une définition diffère d'une pièce à l'autre.
- Demander au candidat de remplir une matrice de conformité : pour chaque exigence, « conforme », « partiellement conforme » ou « non conforme », avec un commentaire.
- Reprendre cette matrice pour la réception.

Souvent oublié : les termes du contrat (« titulaire », « maître d'ouvrage », « service contractant ») qui désignent parfois la même partie sous plusieurs noms.
