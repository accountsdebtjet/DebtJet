# TAS_MC_MINOR_CIVIL: research notes (checked 29 Nov 2026)

## Limit: $15,000 (settled)
- Act s 3 defines a minor civil claim as up to $5,000 "or another amount prescribed".
- SR 2023/77 reg 3(1) prescribes $15,000, in effect from 10 December 2023.
  https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2023-077
- The court's own "What if the defendant lodges a defence?" page uses $15,000:
  https://www.magistratescourt.tas.gov.au/going_to_court/civil_disputes/what_happens_if_the_defendant_lodges_a_defence
- Legal Aid Tasmania also uses $15,000: https://www.legalaid.tas.gov.au/civil-claims
- Out of date: the "Civil disputes" page ($5,000 or less; civil claim $5,001 to $50,000) and the
  "Minor civil claims ($5000 or less)" page still say $5,000.
  https://www.magistratescourt.tas.gov.au/going_to_court/civil_disputes
  https://www.magistratescourt.tas.gov.au/about_us/civil/minor_civil_claims
- The $5,000 split in the Fees Regulations (70 vs 140 fee units) is only a fee band, not the claim limit.
- DebtJet's `limit: 15000` is right. The registry caution for claims over $5,000 is fair while the court pages disagree.

## DebtJet's TAS rules (js/recovery.js): issues found
1. `courtPost: 'Served by the court'` and "The court can also arrange service" in `serveIntro`: not confirmed.
   The court page lists personal service, registered post or a process server only. Bailiffs serve process (Act s 16),
   but no page says the registry serves a claim on request. Suggest removing or confirming with the registry.
2. `serveIntro` says to complete the affidavit of service "if it's served in person". An affidavit of service is needed
   for any method (Rule 43; Rule 116 for default judgment), and registered-post receipts must be attached to it (Rule 40A).
   The court form is a separate Form 3 Affidavit of Service. Same issue in `extraEvidence` ("needed for default judgment
   if served in person").
3. `responseNote`: the defence is due within 21 days after service, but it can still be filed at any time before default
   judgment is entered (Rule 48(2)). Worth saying so.
4. `overText`: "Claims over $50,000 go to the Supreme Court" is mostly right, but the Magistrates Court can hear larger
   claims if all parties consent in writing (Act s 11).
5. `decided` mentions warrants and garnishee orders only. Oral examination and judgment summons are also published options:
   https://www.magistratescourt.tas.gov.au/about_us/civil/judgment_summons_and_oral_examination
6. Fees match the 1 July 2026 ready reckoner ($147.00 up to $5,000; $284.20 over; $9.80 levy included). Note the reckoner
   prints $274.20 for "over $10,000" vs $274.40 for $5,001-$10,000 (likely a typo; total $284.20 is the same).
   Other fees from the Fees Regulations at $1.96 a fee unit: interlocutory application and enforcement process
   25 units = $49.00; counterclaim 70 units = $137.20; bailiff's fee 105 units = $205.80 (payable by the debtor).

## Gaps / cautions
- Court form downloads have no stable public URLs in what I could read; links point to https://www.magistratescourt.tas.gov.au/forms.
- Garnishee Form 25C, the reduce-garnishee form, oral examination and judgment summons forms have no number on the forms page.
- Appeal time: Supreme Court Rules r 684 says 14 days for appeals from an inferior court. I could not confirm a rule
  that names the Magistrates Court (Civil Division) directly, so the 14 days should be checked with the Supreme Court registry.
- Setting-aside a default judgment: the court page gives no time limit; delay must be explained in the affidavit.
