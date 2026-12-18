---
title: Noms de domaine .dz
summary: Qui peut obtenir un nom en .dz, avec quelles pièces, et comment s'assurer qu'il reste au client.
topics: [nom de domaine, .dz, com.dz, NIC-DZ, CERIST, registrar, DNS]
kinds: [cdc, tdr, prd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: NIC-DZ, charte de nommage du .dz, octobre 2018
      url: https://www.nic.dz/static/media/charte.4dabcfc76103cb33b6e4.pdf
    - title: NIC-DZ, naming policy (version anglaise)
      url: https://www.nic.dz/static/media/policy.6aa14c2f0dee64430ea3.pdf
    - title: Loi n° 18-05 du 10 mai 2018 relative au commerce électronique, articles 8 et 9 (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
---

Un nom en `.dz` est réservé à une entité présente en Algérie, qui y a une représentation légale ou qui détient un document de propriété du nom. La demande passe par un bureau d'enregistrement agréé. Le nom appartient à l'entité, jamais au prestataire qui a fait la démarche.

## Choisir l'extension

| Extension             | Usage                                                             |
| --------------------- | ----------------------------------------------------------------- |
| `.dz`                 | Toute entité admise                                               |
| `.com.dz`             | Activité commerciale, exigé pour un site de commerce électronique |
| `.gov.dz`             | Organismes gouvernementaux                                        |
| `.edu.dz`             | Enseignement et recherche                                         |
| `.org.dz`, `.asso.dz` | Organisations et associations                                     |

D'autres existent, comme `.net.dz`, `.art.dz`, `.pol.dz`, `.tm.dz` et `.soc.dz`.

## Règles sur le nom

- De 2 à 24 caractères : lettres sans accent, chiffres et tiret, mais pas uniquement des chiffres.
- Il correspond à la pièce fournie : dénomination, sigle ou marque.
- Les noms génériques, de lieux, de professions et de personnes sont écartés.

## Dossier et délai

Il faut le formulaire signé et un justificatif : registre du commerce, marque enregistrée à l'INAPI (Institut national algérien de la propriété industrielle) ou à l'OMPI, ou texte de création. Une procuration est nécessaire si un tiers agit pour l'entité. Le nom est actif en deux jours ouvrables au plus après un dossier valide. Le serveur DNS primaire du bureau d'enregistrement est en Algérie.

Un nom peut être suspendu si les informations ne sont plus à jour ou en cas d'envoi de messages abusifs. Un changement de bureau d'enregistrement demande une lettre signée du titulaire.

## Dans un cahier des charges

- Écrire que le nom est enregistré **au nom du client**, avec une adresse électronique de contact qui lui appartient.
- Demander les accès au bureau d'enregistrement et à la zone DNS dès le début.
- Dire qui paie le renouvellement et qui surveille l'échéance.
- Vérifier que le nom voulu correspond à une pièce existante. Sinon, déposer d'abord la marque.
- Prévoir les redirections depuis l'ancien site et les réglages de messagerie (SPF, DKIM, DMARC).
- Ajouter le transfert du nom et de la zone à la clause de réversibilité.
