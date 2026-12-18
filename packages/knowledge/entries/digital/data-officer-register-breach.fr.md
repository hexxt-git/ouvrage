---
title: Délégué, registre, journal et violation de données
summary: Les obligations ajoutées en 2025 à la loi 18-07, et le délai de cinq jours pour signaler une violation de données.
topics:
    [
        DPO,
        délégué à la protection des données,
        registre des traitements,
        violation de données,
        notification,
        journalisation,
        loi 25-11,
    ]
kinds: [cdc, brd, srs, frd]
checked: 2026-12-18
confidence: check
sources:
    - title: Loi n° 25-11 du 24 juillet 2025 modifiant et complétant la loi n° 18-07 (JO n° 48 de 2025)
      url: https://www.joradp.dz/FTP/jo-francais/2025/F2025048.pdf
    - title: Loi n° 18-07 du 10 juin 2018, articles 38, 39, 43 et 65 (JO n° 34 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018034.pdf
    - title: DLA Piper, Data protection laws of the world, Algeria
      url: https://www.dlapiperdataprotection.com/index.html?c=DZ&t=law
---

La loi n° 25-11 du 24 juillet 2025 oblige le responsable du traitement à désigner un délégué à la protection des données, à tenir un registre et à journaliser les opérations automatisées. Elle fixe aussi un délai de cinq jours pour signaler une violation à l'ANPDP (Autorité nationale de protection des données à caractère personnel). Le champ exact de ce délai est incertain, voir plus bas.

## Délégué à la protection des données

Le responsable du traitement désigne un délégué, que plusieurs entités peuvent partager, et communique ses coordonnées à l'ANPDP (article 41 bis). Ses missions sont fixées à l'article 41 bis 1.

## Registre et journal

- Registre des traitements, sur papier ou électronique, tenu par le responsable et par le sous-traitant (article 41 bis 2).
- Journal des opérations automatisées : collecte, consultation, modification, communication, effacement. Il indique le motif, la date et l'heure et, si possible, l'identité de l'utilisateur et des destinataires (article 41 bis 3).

## Violation de données : cinq jours

L'article 45 bis 8 demande de notifier la violation à l'ANPDP dans les cinq jours. Le sous-traitant prévient le responsable dès qu'il en a connaissance. Les personnes sont informées si le risque est élevé (article 45 bis 10).

**Point à vérifier.** Les articles 45 bis et suivants figurent dans un titre consacré aux traitements de prévention et de poursuite des infractions. À la lecture du texte, leur application à une entreprise ordinaire se discute, alors que DLA Piper présente le délai comme général. Pour les fournisseurs de services sur réseaux ouverts au public, l'article 43 de la loi de 2018 impose déjà d'avertir sans délai. Retenir cinq jours au plus et demander confirmation à l'ANPDP.

## Analyse d'impact

L'étude d'impact (article 45 bis 6) et la consultation préalable (45 bis 11) sont dans le même titre, avec la même réserve. Les prévoir reste une bonne pratique pour un traitement à risque.

## Dans un cahier des charges

- Nommer le délégué, ou le profil attendu, et l'associer à la validation des exigences.
- Décrire le journal comme une exigence fonctionnelle : événements, champs, durée de conservation, qui le consulte, protection contre la modification.
- Fixer au prestataire un délai d'alerte bien plus court que cinq jours, 24 heures par exemple, et le contenu de l'alerte.
- Demander un export du registre et du journal.
- Prévoir un exercice de gestion d'incident avant la mise en service.
