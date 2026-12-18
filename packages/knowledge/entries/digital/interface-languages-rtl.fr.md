---
title: Langues d'interface et affichage de droite à gauche
summary: Les règles sur l'usage de l'arabe et les exigences à écrire pour une interface en arabe et en français.
topics: [arabe, français, bilingue, RTL, droite à gauche, traduction, interface, localisation]
kinds: [cdc, prd, srs, frd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: Loi n° 91-05 du 16 janvier 1991, généralisation de l'utilisation de la langue arabe (traduction non officielle, Université Laval)
      url: https://axl.cefan.ulaval.ca/afrique/algerie_loi-91.htm
    - title: Ordonnance n° 96-30 du 21 décembre 1996 modifiant la loi n° 91-05 (Université Laval)
      url: https://axl.cefan.ulaval.ca/afrique/algerie_ordonnance-30-1996.htm
    - title: Décret exécutif n° 13-378 du 9 novembre 2013, information du consommateur, article 7 (JO n° 58 de 2013)
      url: https://www.joradp.dz/FTP/jo-francais/2013/F2013058.pdf
    - title: W3C, Structural markup and right-to-left text in HTML
      url: https://www.w3.org/International/questions/qa-html-dir
    - title: W3C, Text layout requirements for the Arabic script
      url: https://www.w3.org/TR/alreq/
---

Une interface destinée au public algérien se prévoit en arabe dès le départ, avec le français selon les utilisateurs. La loi demande l'arabe dans l'administration et pour l'information du consommateur. L'affichage de droite à gauche est une exigence de conception, pas une traduction de fin de projet.

## Ce que demandent les textes

- La loi n° 91-05, modifiée en 1996, impose l'arabe dans les documents, les échanges et la correspondance des administrations, des entreprises et des associations. Son application est inégale, et le français reste courant dans le travail. Pour un document officiel, suivre l'usage de l'organisme et demander l'avis de son service juridique.
- L'information obligatoire du consommateur est rédigée essentiellement en arabe. D'autres langues peuvent s'y ajouter si elles restent lisibles (décret n° 13-378, article 7). Cela touche les fiches produit, les prix, les conditions de vente et les notices.

## Ce que l'affichage de droite à gauche implique

- La direction se déclare dans la page (`dir="rtl"` avec la langue), et non par des réglages visuels.
- La mise en page s'inverse : menus, alignements, flèches, étapes, tableaux. Les logos, les vidéos et les courbes ne s'inversent pas.
- Un champ libre accepte les deux sens : un nom en arabe, une adresse électronique en latin.
- Les textes mêlés (une référence latine dans une phrase arabe) se testent un par un.

## Chiffres, dates et tri

Choisir le style des chiffres, car l'usage algérien est en général celui des chiffres 0 à 9, le format des dates, les noms de mois et la devise. Fixer l'ordre de tri et la recherche en arabe : variantes de lettres, voyelles brèves, noms translittérés en latin de plusieurs façons.

## Dans un cahier des charges

- Lister les langues par public et par support : écran, PDF, courriel, SMS, notice, support.
- Dire laquelle fait foi en cas d'écart.
- Nommer qui traduit, qui relit et qui valide les termes métier, avec un glossaire.
- Demander des textes séparés du code et modifiables sans livraison.
- Exiger des polices arabes lisibles et des PDF arabes corrects, souvent défaillants.
- Prévoir une recette complète en arabe, pas un contrôle de quelques écrans.
