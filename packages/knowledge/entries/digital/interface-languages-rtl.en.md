---
title: Interface languages and right-to-left display
summary: The rules on the use of Arabic and the requirements to write for an interface in Arabic and French.
topics: [Arabic, French, bilingual, RTL, right-to-left, translation, interface, localisation]
kinds: [cdc, prd, srs, frd]
checked: 2026-12-18
confidence: secondary
sources:
    - title: Loi n° 91-05 du 16 janvier 1991, généralisation de l'utilisation de la langue arabe (unofficial French translation, Université Laval)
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

An interface for the Algerian public is planned in Arabic from the start, with French depending on the users. The law asks for Arabic in the administration and in consumer information. Right-to-left display is a design requirement, not a translation done at the end of the project.

## What the texts ask for

- Loi n° 91-05, amended in 1996, imposes Arabic in the documents, exchanges and correspondence of administrations, companies and associations. It is applied unevenly, and French remains common at work. For an official document, follow the body's practice and ask its legal department.
- Mandatory consumer information is written essentially in Arabic. Other languages may be added if they stay legible (décret n° 13-378, article 7). This touches product pages, prices, terms of sale and manuals.

## What right-to-left display involves

- Direction is declared in the page (`dir="rtl"` with the language), not through visual settings.
- The layout mirrors: menus, alignment, arrows, steps, tables. Logos, videos and graphs do not.
- A free text field accepts both directions: a name in Arabic, an email address in Latin letters.
- Mixed text (a Latin reference inside an Arabic sentence) is tested case by case.

## Numbers, dates and sorting

Choose the digit style, since Algerian usage is generally the digits 0 to 9, the date format, the month names and the currency. Set the sort order and the search in Arabic: letter variants, short vowels, names written in Latin letters in several ways.

## In a requirements document

- List languages by audience and by medium: screen, PDF, email, SMS, manual, support.
- Say which one prevails if they differ.
- Name who translates, who proofreads and who validates business terms, with a glossary.
- Ask for texts kept apart from the code and editable without a release.
- Require legible Arabic fonts and correct Arabic PDFs, which often fail.
- Plan full acceptance testing in Arabic, not a check of a few screens.
