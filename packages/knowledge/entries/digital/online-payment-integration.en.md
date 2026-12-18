---
title: Integrating electronic payment
summary: How to accept CIB and Edahabia cards online, the GIE Monétique approval and the duty to offer a payment terminal.
topics: [online payment, CIB, Edahabia, SATIM, GIE Monétique, payment terminal, DZMobPay, QR code]
kinds: [cdc, prd, brd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: GIE Monétique, merchant site approval procedure, version 3.0, January 2021 (in French)
      url: https://cibweb.dz/procedure-homologation.pdf
    - title: Loi n° 18-05 du 10 mai 2018, articles 27 à 29 (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
    - title: Loi n° 23-22 du 24 décembre 2023, loi de finances pour 2024, article 113 (JO n° 86 de 2023)
      url: https://www.joradp.dz/FTP/jo-francais/2023/F2023086.pdf
    - title: Radio algérienne, mobile payment interoperability, 29 November 2025 (in French)
      url: https://news.radioalgerie.dz/fr/node/74971
---

A merchant site accepts Algerian cards after a contract with a bank or Algérie Poste and an authorisation from the GIE Monétique, the group that regulates interbank card payment. E-commerce payment platforms are run by approved banks and Algérie Poste (loi 18-05, article 27).

## The approval path

1. Gather the trade or crafts register entry and the CNRC (national trade register centre) filing as an online seller.
2. Choose the technical route: a module you develop, tested on the test platform with a signed report, or a module already certified, whose developer validates the licence.
3. Receive the authorisation, given for a fixed and renewable period.
4. Go live through the bank that holds the merchant's account.

The GIE may audit the site at any time. The procedure read dates from 2021: ask for the version in force before estimating.

## Mobile payment and QR code

The DZMobPay platform, run by SATIM (the company that routes interbank transactions), allows payment by QR code between institutions. At the end of 2025, seven banks and Algérie Poste, with Baridi Mob, took part, and fifteen banks were targeted for 2026. Check the current list.

## Payment terminal in shops

The 2018 finance law (article 111) requires merchants to offer electronic payment, with a fine of 50,000 DA otherwise. The deadline was put back several times. The 2024 finance law set it at 31 December 2024. Check whether it has been extended since.

## In a requirements document

- Name the methods accepted: CIB, Edahabia, QR code, cash on delivery.
- Say who obtains the authorisation and when. Opening depends on it.
- Describe the failure cases: payment refused, interrupted, debited with no order, double click, late answer from the bank.
- Plan the daily reconciliation between orders and receipts, and refunds.
- Provide a compliant receipt that can be downloaded and printed.
- Never store the full card number or the security code.
