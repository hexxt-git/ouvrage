---
title: Cybercriminalité, conservation des journaux et tests d'intrusion
summary: Les infractions informatiques, la durée de conservation des données de connexion et l'accord écrit nécessaire avant un test d'intrusion.
topics:
    [cybercriminalité, loi 09-04, journaux, logs, test d'intrusion, pentest, données de trafic, code pénal]
kinds: [cdc, tdr, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 09-04 du 5 août 2009, prévention et lutte contre les infractions liées aux TIC (JO n° 47 de 2009)
      url: https://www.joradp.dz/FTP/jo-francais/2009/F2009047.pdf
    - title: Loi n° 04-15 du 10 novembre 2004, code pénal, atteintes aux systèmes de traitement automatisé de données (JO n° 71 de 2004)
      url: https://www.joradp.dz/FTP/jo-francais/2004/F2004071.pdf
    - title: Loi n° 24-06 du 28 avril 2024 modifiant le code pénal (JO n° 30 de 2024)
      url: https://www.joradp.dz/FTP/jo-francais/2024/F2024030.pdf
---

Un fournisseur de services doit garder un an les données qui permettent d'identifier les utilisateurs et leurs communications, et aider les autorités sur demande. Entrer sans droit dans un système est un délit : un test d'intrusion se fait donc toujours avec un accord écrit préalable.

## Conservation des données de trafic

La loi n° 09-04 vise les fournisseurs de services. Sa définition couvre ceux qui permettent de communiquer, mais aussi les entités qui traitent ou stockent des données pour le compte de ces services ou de leurs utilisateurs. Ils doivent :

- prêter assistance aux autorités chargées des enquêtes (article 10) ;
- conserver pendant un an les données d'identification et de trafic (article 11).

Un manquement qui entrave une enquête est puni de six mois à cinq ans d'emprisonnement et de 50 000 à 500 000 DA d'amende. Savoir si une application interne d'entreprise entre dans la définition est à examiner avec un juriste.

## Infractions du code pénal

Peines fixées par la loi n° 24-06 de 2024 :

| Fait                                                           | Emprisonnement | Amende                 |
| -------------------------------------------------------------- | -------------- | ---------------------- |
| Accès ou maintien frauduleux (394 bis)                         | 6 mois à 2 ans | 60 000 à 200 000 DA    |
| Même fait, avec altération du fonctionnement du système        | 1 à 3 ans      | 100 000 à 300 000 DA   |
| Introduction ou modification frauduleuse de données (394 ter)  | 1 à 3 ans      | 500 000 à 2 000 000 DA |
| Faits visant la défense ou un organisme public (394 quinquies) | 2 à 10 ans     | 700 000 à 2 000 000 DA |

La tentative d'accès est visée elle aussi. L'amende d'une personne morale peut atteindre cinq fois le maximum (article 394 sexies).

## Dans un cahier des charges

Pour les journaux :

- les événements enregistrés : connexions, échecs, actions d'administration, exports, changements de droits ;
- une durée d'au moins un an pour les données de connexion si le service est concerné ;
- l'horloge de référence, la protection contre la modification, les personnes qui peuvent les lire ;
- une durée maximale, car ces journaux sont aussi des données personnelles.

Pour un test d'intrusion :

- une autorisation signée par le propriétaire du système, et par l'hébergeur si le système est hébergé ;
- le périmètre, les dates, les adresses d'origine, les actions interdites et un contact d'urgence ;
- le sort des données vues ou copiées ;
- un nouveau test après correction.
