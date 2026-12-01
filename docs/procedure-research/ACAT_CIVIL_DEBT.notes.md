# ACAT_CIVIL_DEBT: notes on DebtJet's existing ACT rules (js/recovery.js, REC_RULES.ACT)

Checked 29 Nov 2026.

1. **Default judgment wording is probably out of date.** `noResponse` points users to ACAT's "Application for Default Judgment – Civil Dispute" form. The ACAT Procedures Rules 2024 (in force since 1 Oct 2024) repealed the default judgment rules (ACT Law Society summary), and ACAT's current forms page no longer lists the form. The current ACAT page says judgment "may be entered" if no response is lodged. The case is listed for a directions hearing, and if a party doesn't take part, ACAT may make final orders without hearing from them. Suggest rewording `noResponse` to describe the directions hearing, and keep the form only as "ask ACAT".
   - https://actlawsociety.asn.au/article/acat-updates-for-act-legal-practitioners
   - https://www.acat.act.gov.au/case-types/civil-disputes
   - https://www.acat.act.gov.au/fees-and-forms/forms
   - The default judgment form also cites the old 2020 Procedures Rules: https://www.acat.act.gov.au/__data/assets/pdf_file/0012/1818678/Application-for-Default-Judgment-Civil-Dispute-AF-2021-32.pdf
2. **Interstate service isn't mentioned.** The check warns about non-ACT respondents but doesn't say a SEPA Form 4 notice must go with the application when the respondent's address is elsewhere in Australia. https://acat.act.gov.au/what-to-expect/lodge-or-serve-documents
3. **Online form and self-service.** ACAT says the online form can't be used if you want to serve the application yourself. `serveIntro` and `lodge` could say so. https://www.acat.act.gov.au/fees-and-forms/online-forms/civil-dispute-application-form
4. **Response time: fine, with more detail available.** Rule 107(1) of the 2024 Rules: 21 days after the application is served. Some third-party guides (AustLII ACT Law Handbook) still say 25 days for postal service, which isn't in the current rules. `responseDays: 21` matches. https://legislation.act.gov.au/DownloadFile/ni/2024-485/current/PDF/2024-485.PDF
5. **Lapse after 6 months (new).** Under rule 69, an application lapses if no party takes a step for 6 months. It was 12 months before. It can be reinstated. This could be a useful reminder on the file.
6. **Enforcement (`decided`).** ACAT has no enforcement page of its own. Orders are enforced by filing in the ACT Magistrates Court (ACAT Act s 71), and the court's guide covers Form 2.49 and the enforcement options. The `decided` text could link to https://courts.act.gov.au/law-and-practice/guide-to-enforcement-of-judgments rather than "ACAT's guidance".
7. **Fees match.** The bands and amounts in `fees` match ACAT's 2026–27 fee list (from 1 July 2026). https://www.acat.act.gov.au/__data/assets/file/0006/3092298/ACAT-fees-2026-27.pdf
8. **Interest calculator rate.** ACAT's calculator page still shows 8.35% "as at 1 January 2024". Don't copy that rate into the app as current. https://www.acat.act.gov.au/InterestCalculator
9. **Not verified:** the exact title of Court Form 2.50. The court's guide only says "Forms 2.50 and 2.51" for an enforcement hearing, so the entry doesn't name it separately. Direct PDF links for ACAT's own forms couldn't be retrieved (except the default judgment form), so those docs link to ACAT's forms page.
