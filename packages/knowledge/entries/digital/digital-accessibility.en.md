---
title: Digital accessibility
summary: What the Algerian texts of 2025 and 2026 ask for people with disabilities, and the technical standard to put in the contract.
topics: [accessibility, disability, WCAG, WCAG 2.2, website, application, screen reader]
kinds: [cdc, prd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 25-01 du 20 février 2025, protection et promotion des personnes ayant des besoins spécifiques, articles 32 et 33 (JO n° 12 de 2025)
      url: https://www.joradp.dz/FTP/jo-francais/2025/F2025012.pdf
    - title: Décret exécutif n° 26-98 du 31 janvier 2026, accessibilité (JO n° 13 de 2026)
      url: https://www.joradp.dz/FTP/jo-francais/2026/F2026013.pdf
    - title: W3C, Web Content Accessibility Guidelines (WCAG) 2.2
      url: https://www.w3.org/TR/WCAG22/
---

Algerian texts ask for access to information and communication for people with disabilities, but those read name no standard for sites and applications. The requirements document must therefore choose one. WCAG 2.2, level AA, is the usual choice.

## What the texts say

- Loi n° 25-01 of 20 February 2025 sets the principle of accessibility, including for information and communication (articles 32 and 33).
- Décret exécutif n° 26-98 of 31 January 2026 details its application. It makes ministries and the bodies concerned take the necessary measures, and names computer tools suited to visual disability, sign language and subtitles (articles 15 to 18).
- The same decree asks for accessibility provisions in the cahiers des charges (specifications) of works, facilities and developments (article 5). The rule targets the built environment, with a check at the building permit stage, not software.

Banks must also give suitable support to customers with a physical disability (Banque d'Algérie règlement n° 25-03).

## What WCAG covers

It rests on four principles: content that is perceivable, operable, understandable and robust. It has three levels, A, AA and AAA. Examples of points that can be checked:

- enough contrast between text and background;
- full keyboard navigation, with a visible marker;
- alternative text for images that carry meaning;
- labelled form fields, errors explained in text;
- subtitles for videos;
- information never carried by colour alone.

## In a requirements document

- Write "conforms to WCAG 2.2, level AA" and list the journeys concerned. "Accessible to all" cannot be verified.
- Combine automatic checks and manual tests. Tools find only part of the defects.
- Test with a screen reader in Arabic and in French, and with people concerned.
- Include PDFs, emails and the mobile application.
- Say who fixes a defect found after go-live, and how fast.
- Ask for a statement of known gaps at delivery.
