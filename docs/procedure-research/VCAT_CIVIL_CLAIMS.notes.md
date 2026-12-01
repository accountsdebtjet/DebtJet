# VCAT_CIVIL_CLAIMS: issues with the existing rules in js/recovery.js (checked 2026-11-29)

1. **Enforcement route has changed / is incomplete.** `decided` says the order "can be enforced through the Magistrates' Court". VCAT now says you email VCAT (reference number + order date) and VCAT forwards the order to the court. Orders up to $100,000 go to the Magistrates' Court; over $100,000 go to the County or Supreme Court. Court fees apply and can be added to the debt.
   https://www.vcat.vic.gov.au/the-vcat-process/decisions/enforce-a-vcat-order
   https://www.mcv.vic.gov.au/civil-matters/enforcement-civil-debt/recording-vcat-monetary-order

2. **"VCAT says your case will not progress until you do" (serveIntro).** That sentence appears in an older copy of the After-you-apply page (node/2016), but the current page at the canonical URL no longer has it. The current checklist says the application progresses once the extract and payment are received. Suggest rewording to "You must send the respondent a copy of the application and supporting documents."
   https://www.vcat.vic.gov.au/case-types/goods-and-services/after-you-apply-goods-and-services-disputes
   https://www.vcat.vic.gov.au/case-types/goods-and-services/apply-goods-and-services/application-checklist

3. **Missing requirement: a paid ASIC (or CAV) extract.** For a company, business name or incorporated association respondent, VCAT says it can't progress the application without the paid extract (not the free summary). Worth adding as a check or as extra evidence.
   https://www.vcat.vic.gov.au/case-types/goods-and-services/apply-goods-and-services

4. **feeNote: two small points.** (a) VCAT's wording is that a *company* applying at the standard rate must include a statutory declaration that turnover is under $300,000 (the threshold is correct). (b) Fee relief (hardship) isn't available to businesses or companies, only to individuals and sole traders. "Hearing fees apply only to claims over $15,000" is still correct (also for non-monetary orders).
   https://www.vcat.vic.gov.au/fees
   https://www.vcat.vic.gov.au/fees/concessions-fee-relief

5. **Fast track mediation.** "Claims up to $10,000" is correct. One VCAT page says $500 to $10,000. There are no hearing fees. If it doesn't settle, the hearing is now on **another day**; older material says the same day.
   https://www.vcat.vic.gov.au/the-vcat-process/mediations-and-compulsory-conferences/fast-track-mediation-and-hearings

6. **Timing of the first order differs between VCAT's own pages.** The apply page says about 16 weeks; the after-you-apply page says about 20 weeks (an older copy said 8). The 52-week overall figure matches. I wrote "some weeks" in the procedure file.

7. **Interstate Form 4.** The existing text is correct (Form 4, Schedule 1, Service and Execution of Process Regulations 2018; VCAT form page https://www.vcat.vic.gov.au/documents/form-4). VCAT's goods and services pages don't state a waiting period. Its renting page says to wait 25 days after interstate service; that may apply here too but isn't confirmed.

8. **noResponse.** This is fine. VCAT's goods and services pages don't describe a default decision on the papers; VCAT's order guide says unanswered points of claim are taken as admitted, and VCAT may decide on the available information if a party doesn't comply or attend.
   https://www.vcat.vic.gov.au/order-guide

Not verified: the contents of the PDF application form (media/456) and the fee amounts for reopening (s120) and the Supreme Court appeal. The PDF downloads were blocked here.
