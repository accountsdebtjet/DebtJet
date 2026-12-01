# NTCAT_SMALL_CLAIM: notes on DebtJet's existing NT rules (js/recovery.js, REC_RULES.NT)

Checked 2026-11-29.

1. **`links.guide` points to an out-of-date process.** `https://nt.gov.au/law/courts-and-tribunals/small-claims` (and its "how to make a small claim" page) still describes the old Local Court small claims process: a statement of claim lodged at the Local Court, a declaration of service on the back, and default judgment after 28 days. Small claims up to $25,000 have been in NTCAT since 2016 (Small Claims Act 2016). Consider using `https://ntcat.nt.gov.au/getting-started/making-application` instead.
   Source: https://nt.gov.au/law/courts-and-tribunals/small-claims/how-to-make-a-small-claim

2. **`links.fees` uses an old URL style.** `https://ntcat.nt.gov.au/fees.shtml`. NTCAT's own pages now link to `https://ntcat.nt.gov.au/getting-started/fees`, and the current schedule is `https://ntcat.nt.gov.au/sites/default/files/ntcat_fees_1_july_2026.pdf`. The fee amounts in `fees` (160/324/648 body corporate; 129/259/518 individual) match the 1 July 2026 schedule, and so does "first hearing day has no fee".

3. **New 28-day limits since 19 June 2026.** NTCAT Amendment Rules 2026 (rules 15, 15A, 15B): applications to reopen, to set aside a default decision, and for internal review must be filed by 4 pm on the day 28 days after the decision, extended only in exceptional circumstances. Nothing in REC_RULES.NT says this yet; worth adding to the `decided` text.
   Source: https://legislation.nt.gov.au/api/sitecore/SubordinateLegislation/PDF?id=6183

4. **`decided` text could be more specific.** NTCAT says the successful party must serve the final orders on the other party, and NTCAT doesn't enforce its orders. Enforcement is by filing a Registrar-certified copy of the order plus an affidavit of the amount unpaid in the Local Court (NTCAT Act s 84; Local Court Form 35C Application for Registration of Order).
   Sources: https://ntcat.nt.gov.au/sites/default/files/is5.2_default_decisions.pdf, https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=12040, https://localcourt.nt.gov.au/sites/default/files/form35c.pdf

5. **`noResponse` is correct** (Form 7, 7 days before the hearing, debt or fixed sum only). One addition from the source: the Form 7 can't be filed earlier than 7 days before, and the matter won't be listed until all proof of service is filed.

6. **Interstate check.** The `checks` caution ("Check with NTCAT that it can hear your claim...") is fine. The Service Guidelines confirm that service outside the NT uses the SEPA Form 4 Notice to Interstate Respondent.

## Gaps and things not verified
- **Local Court enforcement form numbers** (43A, 44A, 47A–47F, 48A–48G, 49A–49C, 50A–50G, 51A) come from the Local Court Rules on NT Legislation (id=4856). Those forms aren't on the Local Court's online civil forms list, and I couldn't confirm that this is the latest version of the rules. The links go to the rules or to the Local Court's "How to get money you are owed" guide.
- **Local Court registration fee:** the 2025–26 fee list shows $194 for "Application for Registration of Order (Interstate Judgment)". It doesn't clearly cover NTCAT orders, so the entry only says "a fee may apply".
- **Withdrawal:** NTCAT Act s 100 says leave is needed unless the rules say otherwise. I couldn't read NTCAT's withdrawing-application page (I hit the fetch limit), so no form is named.
- **Supreme Court appeal:** the time limit and form weren't found. NTCAT's IS7.1 says leave is needed, but s 141(1) reads as a right of appeal for parties on a question of law (s 141(2) requires leave for non-parties). The entry follows NTCAT's wording.
- **Response time:** NTCAT publishes no fixed number of days. It is set in each matter's standard orders, which matches `responseDays: null`.
- **Counterclaim:** the Form 2 guide only mentions a counterclaim in passing, so the entry quotes it cautiously.
