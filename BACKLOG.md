# DebtJet backlog (6 Dec 2026)

How to use this list:
- Agents pick the top unblocked item in the highest-priority section, follow `CLAUDE.md`, and tick the item off with the date and commit.
- **Size:** S is about one session, M is 2–3 sessions, L needs to be split first.
- **Parallel:** says which items can run at the same time as others. Since F5, each area has its own file in `js/`, so items in different areas rarely clash.
- **Owner** means it needs you: an account, approval, a decision, or money.

Company registration is 1 July 2027. There is no customer launch date yet.

---

## P0 — Foundations that make agents faster and safer
Do these first. Each one speeds up everything after it.

| # | Item | Size | Parallel | Notes |
|---|---|---|---|---|
| F1 | ✅ `CLAUDE.md` with the rules and workflow | S | — | Done 28 Nov 2026 |
| F2 | ✅ Browser tests moved into the repo (`tests/e2e/`, `run_all.py`) | S | — | Done 28 Nov 2026. 13 tests pass. |
| F3 | ✅ Run the tests automatically on every push (GitHub Actions) | S | — | Done 28 Nov 2026 (`.github/workflows/tests.yml`). Syntax check plus all browser tests; screenshots are kept for 7 days when a run fails. First run: 13/13 passed in about 2 minutes. |
| F4 | ✅ Real pass/fail checks in the tests | M | — | Done 28 Nov 2026. 122 checks across 13 tests (`tests/e2e/expect.py`, `check.py`), plus interest sums re-calculated to the cent. The test clock is pinned to 28 Nov 2026, so results don't drift. Proven: switching off the "issued before acceptance" rule fails two checks. |
| F5 | ✅ Split `index.html` into `css/app.css` and 15 files in `js/` (plain scripts, no build step) | M | — | Done 28 Nov 2026. Test output and screenshots are identical before and after. `tools/check-scripts.js` (also run on GitHub) guards against duplicate names and load-order mistakes. |
| F6 | ✅ Morning health check | S | — | Done 28 Nov 2026. Scheduled task "DebtJet nightly health check" runs daily at 6:31 am Brisbane (read-only): script check, tests, GitHub runs, Supabase security and performance advisors, and yesterday's commits. Report by push notification and email. |
| F7 | Test database: a Supabase branch (or a second free project) for agents to try migrations on before live | S | Yes | **Owner:** branching needs a paid Supabase plan; a second free project works too. |
| F8 | Fix or retire old tests run5, run6 and run21 (written for older layouts) | S | Yes | |

## P1 — Product: finish the core journey
| # | Item | Size | Parallel | Notes |
|---|---|---|---|---|
| P1 | Send statements and letters from the user’s own Gmail or Outlook, and mark them sent automatically | L | Yes | **Paused 29 Nov 2026**; option 3 (send from the Gmail add-on, needs I4) preferred. Split it: Gmail send (data stays with Google), Outlook send, then logging and auto-sent. Sending is always in the business's own name. |
| P2 | ✅ Server-side terms check in `xero-charges` | S | — | Done 28 Nov 2026. `xero-charges` v2 re-checks each item on the server: terms accepted with evidence, document ready, issued after acceptance, not disputed or waived, approved in manual mode, start date, rate and amount (on Xero's balance), and any cap. Logic in `_shared/terms-check.ts` with 13 unit tests; refusals show in the DebtJet dialog (run42). |
| P3 | ✅ Terms, acceptance and evidence in the claim and evidence pack | M | — | Done 28 Nov 2026. The claim snapshot saves the terms basis; the pack has a new section 3, "Terms and acceptance" (document, acceptance, evidence with file fingerprint, clauses and quotes for interest and each fee). Lodged claims keep the terms as lodged. Claim checks name the terms and clause (run43). |
| P4 | ✅ Xero payments sync | M | — | Done 28 Nov 2026. `xero-sync` v5 records each Xero payment, credit note and prepayment/overpayment allocation (plus one adjustment if Xero's list doesn't add up), so DebtJet's balance equals Xero's amount due. Rows are keyed by Xero id and locked to the sync (migration `20261128120000_xero_payments.sql`). The first sync after this is a full sync. 7 unit tests; run44. |
| P5 | ✅ Calculator rework | M | — | Done 28 Nov 2026. Choose the terms (or no terms), or pick an invoice to use its customer's accepted terms (same result as Overdue invoices; says "No terms on file" when there are none). Shows the most interest the terms allow and what they allow, with clauses (run48). |
| P6 | Teammates: invite staff, set roles (owner, admin, member), and turn on leaked-password protection | M | Yes | **Owner:** decide the roles. |
| P7 | ✅ Contact groups with Xero, and on the contact card | M | — | Done 28 Nov 2026. New edge function `xero-groups` (push / add / remove). "Add to Xero" on DebtJet-made groups; ✕ takes a contact out of a group (in Xero too for Xero groups); the contact card lists groups, adds to a group or a new one, and takes out (run49). |
| P8 | ✅ Leave out invoices past the time limit | S | — | Done 28 Nov 2026. Claim amount has "Leave out invoices past the time limit" (names the invoices and amount); the rest can be claimed, and Eligibility records what was left out (run45). |
| P9 | ✅ Over-limit claims name the next court up | M | — | Done 28 Nov 2026. Each state's over-limit check says which court hears larger claims and its range, and that DebtJet's steps cover the tribunal/court shown only; QLD, ACT and SA link to the court's own page (checked 28 Nov 2026) (run46). |
| P10 | ✅ SA pre-action notice template | S | — | Done 28 Nov 2026. Letters of Demand → "SA pre-action notice": the business's own notice of an intended Magistrates Court claim (name and address for service, the proposed claim, the written response the rules describe, 21 days), as the alternative to a CourtSA Final Notice. New "Your address" field from Settings. The SA eligibility checks point to it (run47). |
| P11 | ✅ Rich editor for statement text and dispute responses | S | — | Done 28 Nov 2026. Bold, italic, underline and lists in the four statement text boxes and in "Our response"; shown formatted on the statement and in the evidence pack. Also fixed: editors in Debt Recovery inherited bold, so Bold toggled the wrong way (run50, run51). |
| P12 | "One next step" header on every case (journey rail plus one primary action) | M | Yes | Builds on the new case statuses (29 Nov). |
| P14 | Payments recorded in DebtJet go to Xero (applied to the invoice through Xero's Payments API, with a chosen bank account) | M | Yes | Today DebtJet blocks manual payments on Xero invoices and points to Xero, so nothing is counted twice. |
| P15 | Per-invoice stage (which reminder or letter each invoice has had) on the case page, since one customer's invoices can be at different stages | M | Yes | Replaces the removed escalation pipeline. |
| R1 | ✅ Procedure library: QLD (QCAT minor debt) | M | — | Done 29 Nov 2026. `js/rec-procedures.js`: 22 documents (QCAT forms 3, 6, 7, 9, 39, 42, 43, 55, 58, SEPA Form 1, and Magistrates Court enforcement forms 9, 46, 70, 71, 74–78) and 20 "what can happen next" events, as ▸ rows on Lodge & serve and Outcome (run56). |
| R2 | ✅ Procedure library: VIC (VCAT civil claims and Magistrates' Court) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R3 | ✅ Procedure library: NSW (Local Court small claims) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R4 | ✅ Procedure library: SA (Magistrates Court minor civil) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R5 | ✅ Procedure library: WA (Magistrates Court minor case) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R6 | ✅ Procedure library: TAS (Magistrates Court minor civil) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R7 | ✅ Procedure library: ACT (ACAT civil disputes) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| R8 | ✅ Procedure library: NT (NTCAT small claims) | M | — | Done 1 Dec 2026 by parallel research agents (see `docs/procedure-research/`). |
| P16 | Claim from an account statement: for customers with many invoices, claim the statement balance as at its date, with the invoices as an attached schedule (claim, evidence pack, letters) | M | Yes | Design confirmed by the owner 4 Dec 2026. Ready to build. |
| P17 | Save space across the app: collapsible ▸ sections (statement invoice notes first, then long sections in Statements, Interest & Fees and the case page) | M | Yes | Owner asked 29 Nov 2026. |
| P18 | Activity feed, next steps: message threads (a reply nested under the letter or email it answers, needs thread IDs from Gmail/Outlook), "Logged by" names, and the feed on the Accounts tab and dashboard | M | Yes | Builds on `js/activity.js` and the `activity_feed` view. |
| P19 | ✅ Xero full-colour (blue) logo for the source marks | S | — | Done 4 Dec 2026. Official file supplied by the owner (`assets/logos/xero-logo-blue.svg`, converted from Xero's RGB PDF); used in light and dark mode. |
| I7 | iMessage, phone and VoIP call logs in the activity feed (imported, with a source mark each) | L | Later | **Owner:** pick a VoIP provider with an API. WhatsApp is excluded by hard rule 6 (no Meta) unless the owner changes that rule. |
| B1 | ✅ Logo master files | S | — | Done 5 Dec 2026: `assets/brand/` SVG and PNG, outlined from Google Sans Bold (Debt yellow, Jet blue), square plane mark as the browser tab icon, Settings logo replaced. Next: stacked, one-colour and white versions. |
| F9 | One e2e test fails intermittently (about 1 run in 3 locally; passes on re-run and on GitHub) | S | Yes | Find which run and fix its timing. |
| D1 | ✅ Redesign phase 2 | L | — | Done 6 Dec 2026: dashboard timeline (the Today page), case picker in Letters and Debt Recovery (run59), case page with money first and a side column for Next step and the contact card (run60), one-line notices and checklist eligibility (run61), one right-hand drawer for Insert and Style, Refresh as an icon (run62). Next: the same treatment for Statements and Interest & Fees (D2). |
| D2 | Redesign phase 3: Account Statements and Interest & Fees (contact picker like the case picker, ruled sections instead of boxed cards, compact lists) | M | Yes | Builds on `js/case-picker.js` and the phase 2 styles at the end of `css/app.css`. |
| R9 | Confirm the open points from the procedure research with each registry: NSW default judgment fee and time limit; TAS appeal time (14 days?); VIC self-represented portal filing; VCAT fees for reopening and appeals; SA and WA direct form links; NT Local Court enforcement form numbers | S | Yes | **Owner** or an agent with phone/email. Notes in `docs/procedure-research/`. |
| R10 | NSW: affidavits and witness statements must not be prepared with AI (Legal Aid NSW). Decide how DebtJet AI drafting is labelled or limited for NSW court documents | S | — | **Owner decision.** |
| P13 | `xero-sync`: treat "Closed / written off" cases like "Paid in full" when finding a contact's open case (it only skips `resolved` now) | S | Yes | Edge function redeploy. Low risk while Xero is disconnected. |

## P2 — Integrations
| # | Item | Size | Parallel | Notes |
|---|---|---|---|---|
| I1 | ServiceM8 connector: import jobs, quotes, signed documents and acceptance evidence | L | Yes | **Owner:** register as a ServiceM8 Development Partner first. |
| I2 | QuickBooks connection (OAuth, invoices, post charges) | L | Yes | **Owner:** create an Intuit developer app. |
| I3 | Outlook add-in using Azure OpenAI in DebtJet's own Azure account | L | Yes | **Owner:** Azure account. |
| I4 | Deploy the Gmail summariser and install the add-on, then test with the demo emails | S | Yes | **Owner:** run the steps in `google/README.md` (an agent can guide you). |
| I6 | Gmail add-on: "Record as terms acceptance" button (Gemini reads the email in Google, sends DebtJet only the date, sender, subject, a reviewed summary and the signed attachment) | M | After I4 | Saves downloading the .eml by hand. |
| I5 | AI in the debtor portal (answers from the business's records only, with human approval) | M | Later | |

## Before taking customers (people, not agents)
These need a human sign-off. Agents can prepare drafts and question lists.
- [ ] **One-off legal review** of the positioning (software, not collection), letter templates, and the disputed-facts feature. Options: a university law clinic, a small-business legal service, or a fixed-fee consult.
- [ ] **Privacy policy and client terms** covering sub-processors (Google, Microsoft, Anthropic, Supabase) and cross-border disclosure.
- [ ] **Independent security check** before real customer data is stored.
- [ ] **Google Workspace Marketplace** verification for the Gmail add-on (OAuth consent screen, move the Apps Script project to the `debtjet` Cloud project).
- [ ] **Accounts:** upgrade Google Cloud to a full account; note the Anthropic API key's expiry date and renew it before then.
- [x] **TAS minor civil claim limit:** $15,000 under SR 2023/77 reg 3 (from 10 Dec 2023), confirmed by the research on 1 Dec 2026; two older court pages still say $5,000.

## Recently done
- 12 Dec 2026: Interest & Fees reworked (run64):
  - Tabs are now Terms · What you charge · Customers · Overdue invoices. The Calculator tab is gone (run48 retired), and posting interest to Xero sits under Overdue invoices.
  - "Your terms of trade" became a strip shared by the first three tabs. A flip tile on the left shows the terms name and type, with a green, amber or red bar for confirmed, to confirm, or can't be used. The back has Open/Edit, Review with DebtJet AI, Add terms and Remove. The arrow (bottom right) opens the list of terms. Beside it: Status, Interest (up to X% a year), Fees, Accepted by. The strip sits flush between the blue rules, with no rule over the tile.
  - The upload box only shows when adding terms (or when there are none yet), with Cancel.
  - Terms tab: the bullet summary is gone; "Key points" and "What these terms allow" stay.
  - Customers tab: one table of who accepted and which overdue customers have nothing on file, with filter chips (All, Verified, Evidence attached, No evidence, Overdue with nothing on file) and "+ Record acceptance".
  - Test data's "Seed terms of trade" renamed "Terms of trade (demo)".
- 7 Dec 2026: case strip in Letters and Debt Recovery: the royal blue rule no longer runs over the case tile, so the tile's own colour bar is the top line there; the figures beside it keep the blue rule (run59).
- 6 Dec 2026 (late): Letters of Demand top bar reworked. Template and "Draft with DebtJet AI" (with the DebtJet mark) on the left; Print and PDF (icon and word) and "Record as sent ▾" on the right, all in royal blue. Record as sent opens a menu asking how the letter went out (Google Workspace, Outlook, post, in person), which replaces the unlabelled send-via box. The duplicate Preview PDF button is gone; "Hide letter / Show letter" hides the preview (remembered on the device). The confirm before recording uses the DebtJet dialog (run63).
- 6 Dec 2026 (late): the invoice-count symbol on tiles is now "INV" in a small box (dashboard and case tile). The case tile sits flush in its strip, touching the top rule, the bottom line and the divider on its right.
- 6 Dec 2026 (late): the case in Letters and Debt Recovery is now a dashboard-style tile: name, amount owing and age bar, coloured by the oldest overdue invoice. The flip icon (top right) turns it over to the oldest invoice and the sidebar-symbol links; the arrow (bottom right, on both sides) opens the case list. Body text across the app is slate `#3F5170` (muted text `#5F6B7D`); headings, totals, key figures and buttons stay royal blue `#1F3A93`. On phones the Insert / Style drawer stays closed until Insert or Style is tapped, opens over the page, and has a close button (run59, run62).
- 6 Dec 2026 (night): case picker redesigned as a ledger strip. A select box (customer initials and name) fills the first cell, then Overdue (overdue invoices only, not ones yet to fall due), Invoices (number overdue and the oldest, in red from 90 days), and Last letter (Letters) or Recovery file (Debt Recovery). The CASE label and the amount in the picker line are gone (run59).
- 6 Dec 2026 (evening): redesign phase 2 (D1) finished, in four parts:
  - Letters of Demand and Debt Recovery: the Cases tab is gone. One case picker sits at the top of both (name, amount owing, a short summary). Click it to search by name or invoice number and filter the list (run59).
  - Case page: total owing comes first. A side column holds Next step (what the records show, with one button: Review charges, Write a letter of demand, Open/Continue Debt Recovery or Send a statement) and a records checklist (terms, postal address, debtor type, ABN check, letter sent). The contact card moved into the same column. On a phone, Next step comes first and the contact card last (run60).
  - Notices are one line each (click to read the rest). Notices that stop a send always show in full. Eligibility in Debt Recovery is a checklist: anything that stops the claim first, then cautions, then information, with passing checks folded into "N checks pass" (run61).
  - Insert and Style share one drawer on the right, with a tab for each. The dark Style bar along the bottom is gone, and the Insert and Style buttons in the top bar open the drawer on that tab. Refresh is now an icon button (run62).
- 6 Dec: Dashboard tiles: customer name on the front of By invoice tiles; the back of every tile has sidebar-symbol links to the case, Interest & Fees, Account statement, Letter of demand and Debt Recovery; switch now reads 4 bands / 8 bands.
- 6 Dec 2026: dashboard v4 live: just two figures (Overdue, Next 30 days) beside the date; small flip tiles (name and amount; click to see the invoices and Open case); invoice count and age bar on customers with several invoices; 4 or 8 colour bands by timing (saved per device); date scale 64 px wide with bracketed two-line dates; a sun for Today; each band folds, one button folds or opens all (run58).
- 5 Dec 2026 (night): new dashboard (D1, first part): the date as the heading; a timeline of open invoices down the page with the oldest debts at the top (90+, 60–89, 30–59, 1–29), a Today line, then due in 7 days, 8–30 days and later; By customer (a customer appears in every band they have invoices in, with just that part) or By invoice, remembered per device; a band with more than 20 items switches to compact rows; tiles open the case (run58). Replaces the age chart, the empty Recent activity box and Cases needing attention. KPIs now: Overdue, Due in the next 7 days, Accrued interest, In recovery.
- 5 Dec 2026 (evening): redesign phase 1 (D0) live: royal blue `#1F3A93` replaces navy (light and dark), sidebar active item without the yellow swash, no yellow row cells, one underline tab style (Interest & Fees, letter designer, Insert panel, Post interest), square filter chips with status dots, KPIs on one ruled line, yellow stroke under total owing, Payment Portal renamed Payment details, royal blue template colour scheme (navy kept as Classic navy).
- 5 Dec 2026: design audit doc; design system "DebtJet Ledger & Marker" (royal blue `#1F3A93` replaces navy); component options and three key screens on a design canvas; new logo (Debt in Signal Yellow, Jet in Jet Blue, Google Sans Bold) in the sidebar, logo files, tab icon and Settings logo.
- 4 Dec 2026 (late): top bar connect button is now just "+"; each connected app shows its own logo to the left of it (Xero's blue round logo, QuickBooks' logo), with no box around it (run57).
- 4 Dec 2026 (night): demo customers for the other seven states and territories, one open case each, all made up (notes say DEMO): Yarra Bend Cafe Group (VIC, $9,800), Harbourview Dental (NSW, $12,450), Port Road Motors (SA, $7,590), Swan Valley Landscapes (WA, $8,260), Derwent Marine Services (TAS, $4,645), Capital Events Hire (ACT, $15,600), Top End Air Conditioning (NT, $5,480). No terms on file for them, so no interest or fees. Bayside (QLD) is unchanged.
- 4 Dec 2026: one shared Activity feed. New `activity_feed` database view joins notes, the contact log, letters, statements, invoices, Xero/QuickBooks payments, charge decisions, terms acceptances and case events. The case page's notes list and Case history became one Activity section; History & correspondence panels show the same feed in compact form. Source marks (DebtJet plane, official Xero and QuickBooks logos, icons for email, calls, messages, letters, documents, portal; no Google logos), Gmail-style quote brackets with ··· for long text, days that fold (remembered), repeats on a day shown as ×N, source chips and search (run54). Migration `20261204120000_activity_feed.sql`. Bayside demo phone and email notes moved into real notes.
- 1 Dec 2026: procedure libraries for all 8 states (R2–R8, 8 forums, 280 documents, 211 events); existing state rules corrected from the research (ACT default judgment removed in 2024 rules, SA express post/Form 31/6 months, TAS $15,000 limit confirmed and service wording, VCAT enforcement and ASIC extract, VIC Form 4B and filing channels, WA fees from 1 July and 1-year service, NT links and enforcement, NSW default judgment fee and 9-month claim removed).
- 29 Nov 2026 (late): Debt Recovery procedure library, QLD first (R1).
- 29 Nov 2026 (night): acceptance evidence from an email file (.eml): the browser keeps only date, sender, subject and the signed attachment (email text never stored); DebtJet AI (`review-evidence`) checks the signed document (signed, by whom, when, right terms and customer) and compares dates with the acceptance and the email (run55). Migration `20261129140000_evidence_email_and_ai_check.sql`. Demo thread "[DEMO] Terms of Trade - signed copy" in the accounts inbox.
- 29 Nov 2026 (evening): case history hidden until "Show" (remembers while you work); repeats in a row, such as portal views, show once with ×N and the date range (run54).
- 29 Nov 2026 (later): case page: no highlight or status menu, lighter total row, escalation pipeline removed, Debt Recovery button in the header; Payments (typed amount, method, reference, spread oldest first or to one invoice, remove with Undo, Xero invoices point to Xero, paid in full when cleared); Notes and contact log (any channel, who, when, promise fields, file up to 10 MB in private storage, edit, remove with Undo, search and filter). Migration `20261129120000_case_notes_and_payments.sql`.
- 29 Nov 2026: case summary reworked (charges, approval note, colour-coded lateness); case statuses follow the journey (13 statuses in 4 groups, change from the case summary, statements and letters move a case forward on their own); demo data reset to one QLD client.
- 28 Nov 2026: Accounts tab (contacts and history merged), statement sent status with auto-detect, Quick find, compact contact rows, bank warning moved to an insert clause.
- 25–27 Nov 2026: terms-based interest and fees with acceptance evidence, terms review by AI, a verified "what these terms allow".
