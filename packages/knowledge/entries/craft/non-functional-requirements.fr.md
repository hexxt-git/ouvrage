---
title: Exigences non fonctionnelles
summary: Les neuf qualités d'un produit selon ISO/IEC 25010:2023, et comment écrire une exigence mesurable pour chacune.
topics:
    [
        exigences non fonctionnelles,
        ISO 25010,
        qualité logicielle,
        performance,
        sécurité,
        disponibilité,
        accessibilité,
    ]
kinds: [cdc, prd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: ISO/IEC 25010:2023, avant-propos et extrait
      url: https://cdn.standards.iteh.ai/samples/78176/13ff8ea97048443f99318920757df124/ISO-IEC-25010-2023.pdf
    - title: ISO 25010 and ISO 9126 (Johner Institute)
      url: https://blog.johner-institute.com/iec-62304-medical-software/iso-25010-and-iso-9126/
    - title: Update on ISO 25010, version 2023 (arc42)
      url: https://quality.arc42.org/articles/iso-25010-update-2023
---

Une exigence non fonctionnelle dit comment le produit doit se comporter, et non ce qu'il fait : vite, sans panne, en sécurité. La norme ISO/IEC 25010:2023 donne une liste de neuf caractéristiques qui sert d'aide-mémoire. Elle fournit les catégories, pas les valeurs.

## Les neuf caractéristiques

| Caractéristique          | Ce qu'elle couvre                                            | Exemple d'exigence                                               |
| ------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------- |
| Adéquation fonctionnelle | fonctions complètes, exactes, utiles                         | les totaux correspondent au centime près au jeu d'essai          |
| Performance              | temps, ressources, capacité                                  | 95 % des pages s'affichent en 3 s au plus, avec 500 utilisateurs |
| Compatibilité            | coexistence, échanges                                        | l'export est relu sans erreur par le logiciel comptable          |
| Capacité d'interaction   | apprentissage, prévention des erreurs, inclusion, assistance | 8 agents sur 10 terminent une saisie sans aide                   |
| Fiabilité                | absence de défaut, disponibilité, reprise                    | service rétabli en 4 h, perte de données limitée à 1 h           |
| Sécurité                 | confidentialité, intégrité, traçabilité, résistance          | toute consultation d'un dossier est journalisée                  |
| Maintenabilité           | modularité, analyse, modification, tests                     | un paramètre change sans livraison de code                       |
| Flexibilité              | adaptation, montée en charge, installation, remplacement     | installable sur un serveur hébergé en Algérie                    |
| Sûreté                   | contraintes d'exploitation, risques, arrêt sûr, alerte       | en cas de panne de capteur, la vanne se ferme                    |

Les valeurs sont des exemples à remplacer.

## Ce qui a changé depuis 2011

L'édition 2023 remplace celle de 2011. Elle ajoute la sûreté, renomme l'utilisabilité en « capacité d'interaction » et la portabilité en « flexibilité ». Elle ajoute l'inclusivité, la résistance et la capacité à monter en charge. Un document qui cite « les huit caractéristiques » renvoie à l'ancienne édition : citer l'année.

## Écrire une exigence mesurable

Six éléments : la situation, l'événement, la partie du système concernée, la réponse attendue, la mesure et la condition de mesure. Choisir un percentile plutôt qu'une moyenne, qui cache les cas lents.

Toutes les qualités ne peuvent pas être maximales en même temps. En retenir trois à cinq prioritaires et le dire : renforcer la sécurité peut coûter en simplicité, la disponibilité coûte de l'argent.

## Dans un cahier des charges

Questions utiles :

- Combien d'utilisateurs au pic, et quel jour de l'année ?
- Combien d'heures d'arrêt l'activité supporte-t-elle ?
- Sur quels appareils, quels réseaux, dans quelles langues ?
- Qui a le droit de voir quelles données, et pendant combien de temps les garde-t-on ?
- Que se passe-t-il pendant une coupure d'électricité ou d'internet ?

Souvent oubliés : l'accessibilité aux personnes handicapées, la croissance des volumes sur cinq ans, les conditions de test, la personne qui mesure.
