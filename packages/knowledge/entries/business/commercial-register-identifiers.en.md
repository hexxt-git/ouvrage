---
title: Commercial register, NIF, NIS and other identifiers
summary: Which numbers identify an Algerian company, who issues them and how to check they are up to date.
topics: [commercial register, RC, CNRC, tax number, NIF, NIS, bank details, identifier]
kinds: []
checked: 2026-12-18
confidence: confirmed
sources:
    - title: Law 04-08 of 14 August 2004 on commercial activities, JO no. 52 of 2004 (in French)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2004/F2004052.pdf
    - title: Law 26-12 of 8 June 2026 amending law 04-08, JO no. 44 of 2026 (in French)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2026/F2026044.pdf
    - title: Executive decree 05-468 of 10 December 2005 (invoice contents), JO no. 80 of 2005 (in French)
      url: https://www.joradp.dz/FTP/JO-FRANCAIS/2005/F2005080.pdf
    - title: Zoom Algérie, getting and checking a NIF (in French)
      url: https://zoomalgerie.com/numero-fiscal-algerien-nif-comment-obtenir/
---

Three numbers identify an Algerian company: the _registre du commerce_ (RC, commercial register number), the _numéro d'identification fiscale_ (NIF, tax number) and the _numéro d'identification statistique_ (NIS, statistical number). They come from three administrations and are checked separately.

## Who issues what

| Identifier | Issued by                                                                           | Used to                                             |
| ---------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| RC         | Centre national du registre du commerce (CNRC, national commercial register centre) | Prove the right to carry on a commercial activity   |
| NIF        | Tax administration                                                                  | Declare and pay tax, issue invoices                 |
| NIS        | Office national des statistiques (ONS, national statistics office)                  | Identify the unit in statistics, appear on invoices |

Two more are often requested: the _article d'imposition_, a reference used by the tax office, and the bank account details (RIB). We found no official text that sets the length of each number: before coding a format check, ask the tax administration, the CNRC and the ONS.

## The commercial register

Anyone carrying on a commercial activity must be registered. The extract is binding evidence towards third parties. The main establishment has one entry and each secondary establishment refers to it. Some regulated activities also need an authorisation or licence: the extract alone is not enough.

## What the 2026 law changed

Since law 26-12 of 8 June 2026:

- a change in the company's situation must be entered on the extract within one month;
- an extract left unchanged carries a fine of DZD 10,000 to 500,000 for an individual and DZD 300,000 to 700,000 for a company;
- after a three-month formal notice without effect, the premises can be closed and the entry then struck off.

An extract whose address, manager or activity no longer matches the offer is therefore a serious sign.

## Checking

The CNRC runs the Sidjilcom portal, where an entry and its status can be looked up. The tax administration offers an online check of the NIF. A copy sent by the supplier does not replace that look-up.

## In a requirements document

- Ask for RC, NIF, NIS and bank details in one form, with the date of the extract.
- Check that the registered activity covers the purpose of the contract.
- In software, store these identifiers as text (leading zeros matter), with the date and result of the last check.
- Plan for parties without an RC: auto-entrepreneur, liberal profession, association, foreign supplier.
- Ask the contractor to report any change during the contract.
