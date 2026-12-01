# SA_MC_MINOR_CIVIL: notes on DebtJet's existing SA rules (js/recovery.js)

Checked 29 Nov 2026. Most of the SA entry is correct ($12,000 limit, $186 claim fee, Final Notice $27.75 / $66.50, 28 days to respond, the 21-day pre-action wait, the under-100-word summary, the directions hearing about six weeks after the defence).

Things wrong, missing or out of date:

1. **Service by "post" should say "express post".** The Law Handbook says postal service must be by express post, with the receipt and an Australia Post tracking printout kept, and Form 42 states the tracking number matches. `serveIntro` says just "post". https://lawhandbook.sa.gov.au/ch14s02s07.php
2. **No service deadline.** The claim must be served within 6 months of issue, unless the court extends it. Not in the SA entry (TAS has `serveWithinMonths`; SA could use `serveWithinMonths: 6`). Same source.
3. **Form 31 Multilingual Notice missing.** It must be served with the claim. Same source.
4. **Proof of service for default judgment.** `serveIntro` and `noResponse` say an affidavit is needed only "if you served the claim yourself" (this matches the Courts SA lodging page). The CourtSA help page says a Form 42 *or* Form 43 (sheriff's affidavit) must have been lodged before the default judgment option appears, so a sheriff-served claim also needs Form 43 on file (the sheriff makes it). Consider "Form 42 (or the sheriff's Form 43)". https://www.courts.sa.gov.au/courtsa-help-centre/lodging/default-judgment/
5. **Default judgment form name.** CourtSA's Request for Default Judgment produces a sealed Form 76B "Application to Registrar – Request Default Judgment". Not named in the entry. Same source.
6. **Overseas respondents.** The defence time is 30 business days if served outside Australia. `responseNote` only covers Australia (it says "within Australia", which is correct but incomplete). https://www.courts.sa.gov.au/civil-cases/defending-a-civil-case/
7. **"Settlement conference" in `hearingLabel`.** No official SA page for minor civil claims describes a "settlement conference". They describe a directions hearing, mediation (court-ordered, any stage) and trial; the UCR form is Form 78C "Notice of ADR Conference". Consider "Directions hearing, mediation or trial". https://www.lawhandbook.sa.gov.au/ch14s02s11.php
8. **Fees not mentioned.** Setting down for trial is $260 (claims up to $4,000) or $783 ($4,001–$12,000), paid within 14 days of the trial date being set; a counterclaim is $186; an investigation or examination summons is $71 (all as at 1 July 2026). Could go in `feeNote`. https://www.courts.sa.gov.au/rules-forms-fees/fees/magcourt-civil-genminor-fees/
9. **`decided` text** points generally to enforcement guidance; the 2023 Investigation Notice (Form 140, no court fee, 28-day response) is the usual first step now. https://lawhandbook.sa.gov.au/ch14s02s12s01.php
10. **`checked: '2026-11-20'`.** Fine, but the sheriff's fee page found is "as at 1 July 2025" (Sheriff's (Fees) Notice 2024), so I left sheriff amounts out of the procedure file. https://www.courts.sa.gov.au/?p=3690

Gaps in the procedure file itself:
- Form 126 appears on the Courts SA site under two titles ("Notice of and Consent to Discontinuance" and "Consent to Discontinuance"). I used the first. Official guidance on when consent is needed wasn't found, so the file says "where it is needed".
- No direct official links were found for Form 51 (only 51S), Forms 61/61S and Form 73A, so those link to the Law Handbook. The courts.sa.gov.au site couldn't be reached directly from this sandbox (proxy 403), so form PDF URLs come from search results, not from a check that they load.
- Interest on judgment (6% simple, per Law Handbook) isn't in the file as a figure, because no official page for it was found.
