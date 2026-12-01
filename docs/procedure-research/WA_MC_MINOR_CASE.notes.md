# WA_MC_MINOR_CASE: issues found in DebtJet's existing WA rules (js/recovery.js, REC_RULES.WA)

1. **`feesFrom: '3 September 2026'` looks wrong.** The amounts ($196.50 / $381.00, bailiff $117.50) match, but the Attorney General Regulations Amendment (Fees and Charges) Regulations 2026 say the fee changes start on **1 July 2026**. I found no later amendment.
   https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_49552.pdf/%24FILE/Attorney%20General%20Regulations%20Amendment%20%28Fees%20and%20Charges%29%20Regulations%202026%20-%20%5B00-00-00%5D.pdf
2. **`feeNote`: "Bailiff service is $117.50 plus travel"** is correct. The travel rates could be added: $2.70 a km (metro) and $3.10 a km (outside metro), one way, from 1 July 2026 (same source).
3. **`feeNote`: "declaration (Form 1)"** is correct for court fees (Magistrates Court (Fees) Regulations, Sch 2 Form 1). Enforcement fees use a separate declaration, **Form 3**, under the Civil Judgments Enforcement Regulations. Enforcement applications cost $164.50 / $247.00 for judgments up to $10,000.
   https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_46388.htm/$FILE/Civil%20Judgments%20Enforcement%20Regulations%202005%20-%20%5B03-s0-01%5D.html
4. **`noResponse`** could name the forms: proof of service is **Form 10** (bailiff's certificate) or **Form 11** (affidavit of service), and the application is **Form 13** (Application for Default Judgment by Claimant). https://magistratescourt.wa.gov.au/f/forms.aspx
5. **`links.fees`** (`magistrates_court_fees.pdf`) couldn't be checked from here. Confirm it still opens and shows the 1 July 2026 fees.
6. **Missing time limit:** the claim must be served within **one year** of lodging (Minor Cases Procedure Rules r 7(3)). It isn't mentioned in `serveIntro`.
   https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_48309.htm/$FILE/Magistrates%20Court%20(Minor%20Cases%20Procedure)%20Rules%202005%20-%20%5B02-j0-00%5D.html
7. **`checks` text: "a lawyer unless everyone agrees or the court allows it"** is consistent with Fact Sheet 3 and s 30 of the Act. No change needed.

Notes on the research:
- The magistratescourt.wa.gov.au forms page lists form numbers, but it doesn't show direct PDF links. Form links therefore point to the forms page. The District Court Form 6 has a direct PDF link.
- The fact sheet PDFs, apart from Fact Sheet 3, couldn't be fetched. Enforcement details come from the Civil Judgments Enforcement Act and Regulations, the court's Self-Represented Litigants Guide, and Legal Aid WA.
- The enforcement "Form 6", "Form 9", "Form 12" and "Form 24" are in the court's enforcement form series. They are separate from the civil procedure forms with the same numbers.
