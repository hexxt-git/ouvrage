---
title: .dz domain names
summary: Who can obtain a .dz name, with which documents, and how to make sure it stays with the client.
topics: [domain name, .dz, com.dz, NIC-DZ, CERIST, registrar, DNS]
kinds: [cdc, tdr, prd, srs]
checked: 2026-12-18
confidence: confirmed
sources:
    - title: NIC-DZ, charte de nommage du .dz, October 2018 (in French)
      url: https://www.nic.dz/static/media/charte.4dabcfc76103cb33b6e4.pdf
    - title: NIC-DZ, naming policy
      url: https://www.nic.dz/static/media/policy.6aa14c2f0dee64430ea3.pdf
    - title: Loi n° 18-05 du 10 mai 2018 relative au commerce électronique, articles 8 et 9 (JO n° 28 de 2018)
      url: https://www.joradp.dz/FTP/jo-francais/2018/F2018028.pdf
---

A `.dz` name is reserved for an entity that is present in Algeria, has legal representation there or holds a document proving ownership of the name. The request goes through an approved registrar. The name belongs to the entity, never to the supplier that handled the request.

## Choosing the extension

| Extension             | Use                                                  |
| --------------------- | ---------------------------------------------------- |
| `.dz`                 | Any eligible entity                                  |
| `.com.dz`             | Commercial activity, required for an e-commerce site |
| `.gov.dz`             | Government bodies                                    |
| `.edu.dz`             | Education and research                               |
| `.org.dz`, `.asso.dz` | Organisations and associations                       |

Others exist, such as `.net.dz`, `.art.dz`, `.pol.dz`, `.tm.dz` and `.soc.dz`.

## Rules on the name

- 2 to 24 characters: unaccented letters, digits and hyphen, but not digits only.
- It matches the document supplied: company name, acronym or trademark.
- Generic names and names of places, professions and people are ruled out.

## File and timing

The request takes a signed form and a proof: trade register entry, trademark registered with INAPI (Institut national algérien de la propriété industrielle, the industrial property institute) or WIPO, or the text that created the body. A power of attorney is needed if a third party acts for the entity. The name is active within two working days at most after a valid file. The registrar's primary DNS server is in Algeria.

A name can be suspended if its information is out of date or if it is used for abusive messages. Changing registrar takes a letter signed by the holder.

## In a requirements document

- Write that the name is registered **in the client's name**, with a contact email address that belongs to the client.
- Ask for access to the registrar account and the DNS zone from the start.
- Say who pays for renewal and who watches the due date.
- Check that the wanted name matches an existing document. If not, register the trademark first.
- Plan redirects from the old site and the email settings (SPF, DKIM, DMARC).
- Add the transfer of the name and the zone to the reversibility clause.
