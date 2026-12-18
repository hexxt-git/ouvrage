---
title: Rules for an e-commerce site
summary: What loi 18-05 requires of an online shop, from registration to refunds.
topics: [e-commerce, loi 18-05, online shop, online seller, CNRC, withdrawal, delivery]
kinds: [cdc, prd, brd, srs, frd]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Loi n° 18-05 du 10 mai 2018 relative au commerce électronique (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
    - title: Décret exécutif n° 19-89 du 5 mars 2019, registre des transactions commerciales électroniques (JO n° 17 de 2019)
      url: https://www.joradp.dz/FTP/jo-francais/2019/F2019017.pdf
---

Selling online takes an entry in the trade or crafts register, a site hosted in Algeria with a `.com.dz` name, and an ordering journey that follows loi n° 18-05 of 10 May 2018. Several of these rules are direct functional requirements.

## Before opening

- Registration, and filing of the domain name with the CNRC (Centre national du registre du commerce, the national trade register centre), articles 8 and 9.
- Check that the product may be sold online. Gambling, alcohol, tobacco, pharmaceuticals and anything that needs a notarised deed are among the exclusions (article 3).

## The offer and the order

- The offer shows the seller's identity, contact details, register and tax numbers, the price with all taxes, delivery, guarantee, and the terms of sale and withdrawal (article 11).
- The order follows three steps: contract terms, check of the details, confirmation. No field may be pre-filled to steer the choice (article 12).
- The customer receives a copy of the contract and an invoice (articles 19 and 20).
- A pre-order cannot be paid for before the product is available (article 15).

## Delivery, returns and refunds

If delivery is late, the customer may send the product back within four working days and is refunded within fifteen days (article 22). The same times apply to a non-conforming or defective product, with return costs borne by the seller (article 23).

## Transaction register

For each sale the seller keeps the contract, the invoice and the receipt. Before the 20th of the following month, the seller sends the CNRC the object, date, amount, payment method and invoice number (décret n° 19-89).

## In a requirements document

- Describe the three ordering steps and their screens.
- Treat mandatory mentions as fields an administrator can edit, not fixed text.
- Add a monthly export for the CNRC and the archiving of contracts.
- Block confirmation when stock is empty (article 24).
- Describe returns and refunds with their time limits and notifications.
- Provide proof of consent to commercial messages.
