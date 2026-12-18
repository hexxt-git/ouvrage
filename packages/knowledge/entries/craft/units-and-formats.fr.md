---
title: Unités, monnaie, dates, téléphones et adresses
summary: Les formats à employer en Algérie pour les nombres, les montants, les dates, les numéros de téléphone et les adresses.
topics: [dinar, DZD, format de date, numéro de téléphone, code postal, adresse, semaine de travail, unités]
kinds: []
checked: 2026-12-18
confidence: secondary
sources:
    - title: Telephone numbers in Algeria (Wikipedia)
      url: https://en.wikipedia.org/wiki/Telephone_numbers_in_Algeria
    - title: Postal codes in Algeria (Wikipedia)
      url: https://en.wikipedia.org/wiki/Postal_codes_in_Algeria
    - title: Algeria address format (GeoPostcodes)
      url: https://www.geopostcodes.com/en-GB/country/algeria/address-format/
    - title: Décret exécutif n° 09-244 du 22 juillet 2009, horaires de travail (Journal officiel n° 44 de 2009)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2009/F2009044.pdf
    - title: Journal officiel n° 9 de 2026, exemples de montants et de dates
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2026/F2026009.pdf
---

L'Algérie emploie le système métrique, le dinar algérien (DA, code ISO DZD), la date jour/mois/année et une semaine de travail du dimanche au jeudi. Fixer ces formats en tête du document évite des erreurs de chiffrage.

## Montants et nombres

- Virgule pour les décimales : 1 250,50 DA.
- Séparateur de milliers : l'espace en rédaction française courante ; le Journal officiel emploie aussi le point (1.250,50). Ne pas mélanger les deux.
- Toujours indiquer hors taxes (HT) ou toutes taxes comprises (TTC).
- Préciser « DA » ou « milliers de DA », « millions de DA ». À l'oral, beaucoup de gens comptent en centimes : faire confirmer tout montant dicté.
- Pour un prix en devises, écrire la monnaie, le cours retenu et sa date.

## Dates et heures

Écrire « 18 décembre 2026 » ou 18/12/2026, et l'heure sur 24 heures. Les textes officiels donnent aussi la date hégirienne. Les fêtes religieuses suivent le calendrier lunaire : leur date change chaque année et ne doit pas être codée en dur.

## Semaine de travail

Dans les administrations, la semaine va du dimanche au jeudi, de 8 h à 12 h et de 13 h à 16 h 30, avec des horaires d'été particuliers dans des wilayas du Sud (décret n° 09-244). Le repos tombe donc le vendredi et le samedi. Les entreprises peuvent avoir d'autres horaires : le demander.

## Téléphones

| Type                | National      | International     |
| ------------------- | ------------- | ----------------- |
| Mobile (05, 06, 07) | 0550 12 34 56 | +213 550 12 34 56 |
| Fixe                | 021 12 34 56  | +213 21 12 34 56  |

Le zéro initial disparaît après +213. Un mobile a neuf chiffres après l'indicatif du pays, un fixe huit : une validation à longueur unique refuse l'un des deux.

## Adresses

Ordre habituel : nom, numéro et rue, cité ou lotissement, code postal et commune, wilaya. Le code postal a cinq chiffres et commençait par le code de la wilaya (16000 pour Alger). Les codes des onze wilayas créées en 2026 n'ont pas pu être confirmés : vérifier auprès d'Algérie Poste.

Beaucoup d'adresses n'ont ni numéro ni nom de rue. Prévoir un champ de repère (« en face de la mosquée ») et des coordonnées GPS.

## Dans un cahier des charges

- Unités du système international avec leur symbole : m², m³/h, kW, °C.
- « Jours calendaires » ou « jours ouvrés », avec la définition du jour ouvré.
- Pour un logiciel : format interne unique (ISO 8601 pour les dates, +213 pour les téléphones), et affichage selon la langue.
- Souvent oubliés : l'arrondi des montants, le montant en lettres sur les pièces contractuelles, le fuseau horaire (UTC+1).
