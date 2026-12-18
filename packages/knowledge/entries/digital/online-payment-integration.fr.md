---
title: Intégrer le paiement électronique
summary: Comment accepter les cartes CIB et Edahabia en ligne, l'homologation du GIE Monétique et l'obligation de terminal de paiement.
topics: [paiement en ligne, CIB, Edahabia, SATIM, GIE Monétique, TPE, DZMobPay, QR code]
kinds: [cdc, prd, brd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: GIE Monétique, procédure d'homologation des sites marchands, version 3.0 de janvier 2021
      url: https://cibweb.dz/procedure-homologation.pdf
    - title: Loi n° 18-05 du 10 mai 2018, articles 27 à 29 (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
    - title: Loi n° 23-22 du 24 décembre 2023, loi de finances pour 2024, article 113 (JO n° 86 de 2023)
      url: https://www.joradp.dz/FTP/jo-francais/2023/F2023086.pdf
    - title: Radio algérienne, interopérabilité du paiement mobile, 29 novembre 2025
      url: https://news.radioalgerie.dz/fr/node/74971
---

Un site marchand accepte les cartes algériennes après un contrat avec une banque ou Algérie Poste et une autorisation du GIE Monétique, le groupement qui régule la monétique interbancaire. Les plates-formes de paiement du commerce électronique sont exploitées par les banques agréées et Algérie Poste (loi 18-05, article 27).

## Le parcours d'homologation

1. Réunir le registre du commerce ou de l'artisanat et l'inscription au CNRC comme e-fournisseur.
2. Choisir la voie technique : un module développé par soi-même, testé sur la plate-forme d'essai avec procès-verbal, ou un module déjà certifié, dont le développeur valide la licence.
3. Recevoir l'autorisation, donnée pour une durée déterminée et renouvelable.
4. Passer en production par la banque qui tient le compte du commerçant.

Le GIE peut contrôler le site à tout moment. La procédure lue date de 2021 : demander la version en vigueur avant de chiffrer.

## Paiement mobile et QR code

La plate-forme DZMobPay, gérée par la SATIM (société qui assure le routage interbancaire), permet de payer par QR code entre établissements. Fin 2025, sept banques et Algérie Poste, avec Baridi Mob, y participaient, et quinze banques étaient visées pour 2026. Vérifier la liste actuelle.

## Terminal de paiement en magasin

La loi de finances pour 2018 (article 111) oblige les commerçants à proposer un paiement électronique, sous peine de 50 000 DA d'amende. L'échéance a été repoussée plusieurs fois. La loi de finances pour 2024 la fixait au 31 décembre 2024. Vérifier s'il y a eu un report depuis.

## Dans un cahier des charges

- Nommer les moyens acceptés : CIB, Edahabia, QR code, paiement à la livraison.
- Dire qui obtient l'autorisation et quand. Elle conditionne l'ouverture.
- Décrire les cas d'échec : paiement refusé, interrompu, débité sans commande, double clic, retour tardif de la banque.
- Prévoir le rapprochement quotidien entre commandes et encaissements, et le remboursement.
- Fournir un reçu conforme, téléchargeable et imprimable.
- Ne jamais stocker le numéro complet de carte ni le code de sécurité.
