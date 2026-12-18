---
title: Units, currency, dates, phones and addresses
summary: The formats to use in Algeria for numbers, amounts, dates, phone numbers and addresses.
topics: [dinar, DZD, date format, phone number, postal code, address, working week, units]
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

Algeria uses the metric system, the Algerian dinar (DA, ISO code DZD), day/month/year dates and a working week from Sunday to Thursday. Setting these formats at the top of the document prevents pricing errors.

## Amounts and numbers

- In French text, a comma marks decimals: 1 250,50 DA. In English text, write DZD 1,250.50.
- Thousands separator in French: a space in ordinary writing; the Journal officiel (official gazette) also uses a point (1.250,50). Do not mix them.
- Always state excluding tax (HT, hors taxes) or including tax (TTC, toutes taxes comprises).
- Specify "DZD", "thousand DZD" or "million DZD". In speech many people count in centimes: confirm any dictated amount.
- For a price in foreign currency, write the currency, the rate used and its date.

## Dates and times

Write "18 December 2026" or 18/12/2026, and the time on 24 hours. Official texts also give the Hijri date. Religious holidays follow the lunar calendar: their date changes every year and must not be hard-coded.

## Working week

In public offices the week runs from Sunday to Thursday, 8:00 to 12:00 and 13:00 to 16:30, with special summer hours in some southern wilayas (decree n° 09-244). Rest days are therefore Friday and Saturday. Companies may keep other hours: ask.

## Phones

| Type                | National      | International     |
| ------------------- | ------------- | ----------------- |
| Mobile (05, 06, 07) | 0550 12 34 56 | +213 550 12 34 56 |
| Landline            | 021 12 34 56  | +213 21 12 34 56  |

The leading zero disappears after +213. A mobile has nine digits after the country code, a landline eight: a check for one fixed length refuses one of them.

## Addresses

Usual order: name, number and street, housing estate (cité or lotissement), postal code and commune, wilaya. The postal code has five digits and used to start with the wilaya code (16000 for Algiers). The codes of the eleven wilayas created in 2026 could not be confirmed: check with Algérie Poste.

Many addresses have neither a number nor a street name. Plan a landmark field ("opposite the mosque") and GPS coordinates.

## In a requirements document

- International System units with their symbol: m², m³/h, kW, °C.
- "Calendar days" or "working days", with working day defined.
- For software: a single internal format (ISO 8601 for dates, +213 for phones), and display by language.
- Often forgotten: rounding of amounts, the amount in words on contract documents, the time zone (UTC+1).
