  /* ---------- Debt Recovery: procedure library (documents and what can happen next), per forum ---------- */
  // Researched from each tribunal's or court's own pages (see `sources`), with the date checked.
  // Describes published steps only; never legal advice. Shown as collapsible ▸ rows on Lodge & serve and Outcome.
  // Add a forum by adding an entry keyed by its `forum` code in REC_RULES (recovery.js).

  var REC_PROC_STAGES = [
    ['lodge', 'Lodging'], ['serve', 'Serving'], ['response', 'Their response'], ['hearing', 'Mediation and hearing'],
    ['decision', 'Decision'], ['enforce', 'If the order isn’t paid'], ['other', 'Other steps']
  ];
  // Which stages matter at each file status (the first is "now").
  var REC_PROC_NOW = { preparing: ['lodge'], lodged: ['serve'], served: ['response'], responded: ['hearing', 'response'], no_response: ['response', 'decision'],
    hearing: ['hearing', 'decision'], decided: ['decision', 'enforce'], enforcing: ['enforce'], paid: ['decision'], closed: ['decision'], withdrawn: ['other'] };
  var REC_PROC_BY = { you: 'You', them: 'The respondent', either: 'Either party', tribunal: 'The tribunal', court: 'The court' };

  var REC_PROC = {
    QCAT_MINOR_DEBT: {
      checked: '2026-11-29',
      enforceBody: 'Magistrates Court of Queensland',
      sources: [
        ['QCAT: Application for minor civil dispute – minor debt', 'https://www.qcat.qld.gov.au/case-types/debt-disputes/debt-dispute-process/application-for-minor-civil-dispute-minor-debt/application-for-minor-civil-dispute-minor-debt/application-for-minor-civil-dispute-minor-debt'],
        ['QCAT: Service of minor debt applications', 'https://www.qcat.qld.gov.au/applications/serving-applications-documents/service-in-minor-debt'],
        ['QCAT: Responding to a minor civil dispute application', 'https://www.qcat.qld.gov.au/case-types/debt-disputes/responding'],
        ['QCAT: Decisions by default', 'https://www.qcat.qld.gov.au/qcat-decisions/decisions-by-default'],
        ['QCAT: Debt dispute process', 'https://www.qcat.qld.gov.au/case-types/debt-disputes/debt-dispute-process'],
        ['QCAT: Reopening a matter', 'https://www.qcat.qld.gov.au/qcat-decisions/reopening-a-matter'],
        ['QCAT: Appealing a QCAT decision', 'https://www.qcat.qld.gov.au/qcat-decisions/appealing-a-decision/appealing-a-qcat-decision'],
        ['QCAT: Withdrawing an application', 'https://www.qcat.qld.gov.au/applications/withdrawing-an-application'],
        ['QCAT: Enforcing a QCAT decision', 'https://www.qcat.qld.gov.au/qcat-decisions/enforcing-a-qcat-decision'],
        ['Queensland Courts: Enforcing a tribunal order', 'https://www.courts.qld.gov.au/types-of-cases/money-disputes/enforcing-a-tribunal-order'],
        ['LawRight: Enforcing money orders in the Magistrates Court', 'https://lawright.org.au/?p=5622']
      ],
      docs: {
        f3: { no: 'Form 3', name: 'Application for minor civil dispute – minor debt', by: 'you', stage: 'lodge', when: 'To start the claim. Lodge online in QCase, or at a QCAT or Magistrates Court registry, and pay the fee.', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0019/100855/form-03-app-mcd-minor-debt-dispute.pdf' },
        sepa1: { no: 'SEPA Form 1', name: 'Notice for interstate service (minor debt)', by: 'you', stage: 'serve', when: 'Served with the application when the respondent is outside Queensland (Service and Execution of Process Act).', link: 'https://www.qcat.qld.gov.au/resources/forms/forms-general' },
        f9: { no: 'Form 9', name: 'Affidavit of service', by: 'you', stage: 'serve', when: 'Proof of how and when the application was served. Signed before a JP, commissioner for declarations or solicitor.', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0018/100863/form-09-affidavit-of-service.pdf' },
        f42: { no: 'Form 42', name: 'Application to extend or shorten a time limit or for waiver of compliance with procedural requirement', by: 'either', stage: 'serve', when: 'For example, more time to serve than the 90 days allowed.', link: 'https://www.qcat.qld.gov.au/applications/civil-dispute-process/interlocutory-applications/cad-interlocutory-applications/application-to-extend-or-shorten-time-limit-or-waive-compliance/application-to-extend-or-shorten-time-limit-or-waive-compliance' },
        f7: { no: 'Form 7', name: 'Response to minor civil dispute – minor debt', by: 'them', stage: 'response', when: 'Within 28 days of being served. They lodge it with QCAT and give you a copy. They can also respond online.', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0015/100860/form-07-response-to-mcd-minor-debt.pdf' },
        f6: { no: 'Form 6', name: 'Request for decision by default – minor civil dispute – minor debt', by: 'you', stage: 'response', when: 'If no response is lodged within 28 days of service. Includes an affidavit of service (Part B).', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0005/100859/form-06-req-for-decision-by-default-mcd.pdf' },
        notice: { no: 'Notice', name: 'Notice of mediation or hearing', by: 'tribunal', stage: 'hearing', when: 'Sent by QCAT after a response. Claims over $1,500 usually go to mediation first; smaller claims usually go straight to a hearing.', link: 'https://www.qcat.qld.gov.au/case-types/debt-disputes/debt-dispute-process' },
        order: { no: 'Decision', name: 'QCAT decision (order)', by: 'tribunal', stage: 'decision', when: 'Made at the hearing, after mediation if the parties ask, or on the papers for a default decision.', link: 'https://www.qcat.qld.gov.au/case-types/debt-disputes/debt-dispute-process' },
        f55: { no: 'Form 55', name: 'Application to set aside or amend a default decision', by: 'them', stage: 'decision', when: 'The respondent’s way to challenge a default decision. It must explain why no response was lodged and include their response.', link: 'https://www.qcat.qld.gov.au/qcat-decisions/decisions-by-default' },
        f43: { no: 'Form 43', name: 'Application for reopening, correction, renewal or amendment', by: 'either', stage: 'decision', when: 'Reopening: within 28 days of being given notice of the decision. A fee applies.', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0011/101090/form-43-app-reopening-correction-renewal-amendment.pdf' },
        f39: { no: 'Form 39', name: 'Application for leave to appeal or appeal', by: 'either', stage: 'decision', when: 'Minor civil dispute decisions need leave (permission) to appeal. Within 28 days. A fee applies.', link: 'https://www.qcat.qld.gov.au/__data/assets/pdf_file/0016/101086/Form-39-application-for-leave-to-appeal.pdf' },
        f58: { no: 'Form 58', name: 'Application for leave to withdraw an application or referral / Notice of withdrawal', by: 'you', stage: 'other', when: 'If the debt is paid or settled. In QCase you can withdraw the application directly.', link: 'https://www.qcat.qld.gov.au/applications/withdrawing-an-application' },
        reg: { no: 'Copy + affidavit', name: 'Copy of the QCAT order, with an affidavit of the amount unpaid', by: 'you', stage: 'enforce', when: 'Filed with the Magistrates Court (orders up to $150,000) to enforce. Free. Within 6 years of the order. Affidavit signed before a JP, commissioner for declarations or solicitor.', link: 'https://www.courts.qld.gov.au/types-of-cases/money-disputes/enforcing-a-tribunal-order' },
        c71: { no: 'Court Form 71', name: 'Statement of financial position', by: 'you', stage: 'enforce', when: 'Sent to the debtor before you apply for an enforcement hearing. The debtor fills it in and returns it within 14 days.', link: 'https://lawright.org.au/?p=5622' },
        c9: { no: 'Court Form 9', name: 'Application', by: 'you', stage: 'enforce', when: 'Asks the court for an enforcement hearing summons, or to issue an enforcement warrant.', link: 'https://lawright.org.au/?p=5622' },
        c46: { no: 'Court Form 46', name: 'Affidavit', by: 'you', stage: 'enforce', when: 'Filed with an enforcement hearing application: the amount owed, steps taken, whether a statement of financial position came back.', link: 'https://lawright.org.au/?p=5622' },
        c70: { no: 'Court Form 70', name: 'Enforcement hearing summons', by: 'you', stage: 'enforce', when: 'Served on the debtor at least 14 days before the enforcement hearing. Lists the documents they must bring.', link: 'https://lawright.org.au/?p=5622' },
        c74: { no: 'Court Form 74', name: 'Statement supporting application for enforcement warrant', by: 'you', stage: 'enforce', when: 'Filed with the application for a warrant. Completed no more than 2 days before filing.', link: 'https://lawright.org.au/?p=5622' },
        c75: { no: 'Court Form 75', name: 'Enforcement warrant (seizure and sale of property)', by: 'court', stage: 'enforce', when: 'A bailiff seizes and sells the debtor’s property. A deposit may be needed.', link: 'https://lawright.org.au/?p=5622' },
        c76: { no: 'Court Form 76', name: 'Enforcement warrant (redirection of debt)', by: 'court', stage: 'enforce', when: 'Someone who owes the debtor money pays you instead.', link: 'https://lawright.org.au/?p=5622' },
        c77: { no: 'Court Form 77', name: 'Enforcement warrant (regular redirection from a financial institution account)', by: 'court', stage: 'enforce', when: 'A bank redirects regular amounts from the debtor’s account to you.', link: 'https://lawright.org.au/?p=5622' },
        c78: { no: 'Court Form 78', name: 'Enforcement warrant (redirection of earnings)', by: 'court', stage: 'enforce', when: 'The debtor’s employer pays part of their wages to you.', link: 'https://lawright.org.au/?p=5622' }
      },
      events: [
        { stage: 'lodge', title: 'QCAT stamps (seals) your application', means: 'You get back a sealed copy with a file number. That copy is what you serve.', steps: ['Record the date lodged and the file number on this tab.', 'Serve the sealed copy within 90 days.'], docs: ['f3'] },
        { stage: 'serve', title: 'Serving the application', means: 'You must give the sealed application to each respondent within 90 days of lodging. QCAT allows post, personal service, or email or fax only if their address for service includes one. A company can be served by leaving or posting it to its registered office (check ASIC).', steps: ['Serve it yourself, or pay a Magistrates Court bailiff, commercial agent or process server.', 'Keep proof: an affidavit of service, which Form 6 also asks for if you later need a default decision.', 'Record the date and method here. Their 28 days to respond run from when they receive it.'], docs: ['f9'] },
        { stage: 'serve', title: 'The respondent is outside Queensland', means: 'QCAT says you can still apply if the agreement was made in Queensland. Interstate service uses the Service and Execution of Process Act notice.', steps: ['Serve the SEPA Form 1 notice with the application.'], docs: ['sepa1'] },
        { stage: 'serve', title: 'You can’t serve within 90 days', means: 'The application must be served within 90 days of lodging.', steps: ['Ask QCAT for more time, or to allow another way of serving, using Form 42.'], docs: ['f42'] },
        { stage: 'response', title: 'They lodge a response (Form 7)', means: 'They have 28 days from receiving the application to lodge a response with QCAT and give you a copy. A counter-application isn’t allowed in a minor debt claim.', steps: ['Read it and add each point they dispute on the Disputed facts tab, so your records-based reply is ready.', 'Wait for QCAT’s notice: claims over $1,500 usually go to mediation first; smaller claims usually go straight to a hearing.'], docs: ['f7', 'notice'] },
        { stage: 'response', title: 'No response after 28 days', means: 'You can ask QCAT for a decision by default. QCAT decides from the papers; nobody attends, and the respondent isn’t told first.', steps: ['Lodge Form 6 with the affidavit of service (Part B).', 'Set this file’s status to “No response”.'], docs: ['f6'] },
        { stage: 'response', title: 'They say you owe them money', means: 'They can’t counter-apply in a minor debt claim. They could start their own application, which would be served on you.', steps: ['Keep any separate application on its own file.'], docs: [] },
        { stage: 'hearing', title: 'Notice of mediation', means: 'A mediator helps you both try to agree. The mediator doesn’t decide who is right. If you agree, the terms can be written down, signed, and made a QCAT order if you both ask.', steps: ['Bring your evidence pack and a payment plan you could accept.', 'If you don’t agree, QCAT lists a hearing on another day.'], docs: ['notice'] },
        { stage: 'hearing', title: 'Notice of hearing', means: 'The claim is heard and decided, usually at the Magistrates Court registry named in the notice.', steps: ['Record the date and time on this tab.', 'Bring the evidence pack, with copies for the tribunal and the respondent.', 'If you can’t attend, contact the registry before the date.'], docs: ['notice'] },
        { stage: 'decision', title: 'QCAT orders them to pay', means: 'The decision sets the amount and any date to pay.', steps: ['Record the outcome and the date payment is due.', 'Log payments on the case page as they come in.'], docs: ['order'] },
        { stage: 'decision', title: 'A default decision is made', means: 'It can be enforced like any other decision. The respondent may apply to set it aside.', steps: ['Record the decision; check for any Form 55 application served on you.'], docs: ['order', 'f55'] },
        { stage: 'decision', title: 'They apply to set aside the default decision (Form 55)', means: 'QCAT reviews it and tells both parties. If it’s set aside, the claim goes to mediation or a hearing.', steps: ['Read their reasons and response; add disputed points to the Disputed facts tab.'], docs: ['f55'] },
        { stage: 'decision', title: 'A party applies to reopen (Form 43)', means: 'For example, if a party didn’t attend. It must be lodged within 28 days of being given notice of the decision.', steps: [], docs: ['f43'] },
        { stage: 'decision', title: 'A party asks for leave to appeal (Form 39)', means: 'Minor civil dispute decisions can only be appealed with leave (permission), within 28 days, and only on specific grounds.', steps: [], docs: ['f39'] },
        { stage: 'enforce', title: 'The order isn’t paid', means: 'File a copy of the order with an affidavit of the amount unpaid at the Magistrates Court (orders up to $150,000). Filing is free, within 6 years of the order. It then counts as a court order.', steps: ['Choose a registry near you or the debtor.', 'Then use the court’s enforcement steps below.'], docs: ['reg'] },
        { stage: 'enforce', title: 'Find out what they can pay', means: 'A statement of financial position asks the debtor about their property, assets and earnings. They return it within 14 days.', steps: ['Send Court Form 71 before applying for an enforcement hearing.'], docs: ['c71'] },
        { stage: 'enforce', title: 'Enforcement hearing', means: 'The debtor is summoned to court to answer questions about their finances, so you can choose how to recover the debt.', steps: ['File Court Form 9 with a Form 46 affidavit.', 'Serve the Form 70 summons at least 14 days before the hearing.'], docs: ['c9', 'c46', 'c70'] },
        { stage: 'enforce', title: 'Enforcement warrant', means: 'A warrant directs the bailiff, a bank, an employer or someone who owes the debtor money to pay towards the order.', steps: ['File Court Form 9, Form 74 and the warrant form that fits (75 seizure and sale, 76 redirection of debt, 77 bank account, 78 earnings).'], docs: ['c9', 'c74', 'c75', 'c76', 'c77', 'c78'] },
        { stage: 'enforce', title: 'They offer to pay by instalments', means: 'You can agree a repayment plan instead of further enforcement.', steps: ['Record the plan and log payments on the case page.'], docs: [] },
        { stage: 'other', title: 'The debt is paid or settled', means: 'Withdraw the application so QCAT closes it.', steps: ['Withdraw in QCase, or lodge Form 58.', 'Set this file’s status to Paid or Withdrawn.'], docs: ['f58'] }
      ]
    }
  };

  // ▸ rows for the stages that matter on this tab, the current stage first and marked.
  function recProcHtml(R, m, tabStages){
    var P = REC_PROC[R.forum];
    if(!P) return '<details class="rp"><summary><b>What can happen next</b><span class="rp-sub">Detailed steps for ' + escapeHtml(R.short) + ' are being added</span></summary><div class="rp-body"><p class="muted small">Until then, use ' + escapeHtml(R.theShort || R.short) + '’s own guide.</p><a class="btn ghost sm" href="' + escapeHtml(R.links.guide) + '" target="_blank" rel="noopener">' + escapeHtml(R.applyLabel || 'Official guide') + ' ↗</a></div></details>';
    var now = (m && REC_PROC_NOW[m.status]) || ['lodge'];
    var order = tabStages.slice().sort(function(a, b){ var ia = now.indexOf(a), ib = now.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    var label = {}; REC_PROC_STAGES.forEach(function(s){ label[s[0]] = s[1]; });
    var docRow = function(id){ var d = P.docs[id]; if(!d) return ''; return '<li><a href="' + escapeHtml(d.link) + '" target="_blank" rel="noopener"><b>' + escapeHtml(d.no) + '</b> ' + escapeHtml(d.name) + ' ↗</a><span class="rp-by">' + escapeHtml(REC_PROC_BY[d.by] || '') + '</span></li>'; };
    var evs = '';
    order.forEach(function(st){
      var list = P.events.filter(function(e){ return e.stage === st; }); if(!list.length) return;
      evs += '<div class="rp-stage"><div class="rp-stage-h">' + escapeHtml(label[st]) + (now[0] === st ? ' <span class="rp-now">Now</span>' : '') + '</div>'
        + list.map(function(e){
          return '<details class="rp-ev"><summary>' + escapeHtml(e.title) + '</summary><div class="rp-ev-body"><p>' + escapeHtml(e.means) + '</p>'
            + (e.steps.length ? '<ul class="rp-steps">' + e.steps.map(function(s){ return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ul>' : '')
            + (e.docs.length ? '<ul class="rp-docs-in">' + e.docs.map(docRow).join('') + '</ul>' : '') + '</div></details>';
        }).join('') + '</div>';
    });
    var ids = Object.keys(P.docs);
    var lib = '<details class="rp-lib"><summary>All ' + escapeHtml(R.short) + ' documents (' + ids.length + ')</summary><div class="rp-body">'
      + REC_PROC_STAGES.map(function(s){
          var ds = ids.filter(function(id){ return P.docs[id].stage === s[0]; }); if(!ds.length) return '';
          return '<div class="rp-stage-h">' + escapeHtml(s[1]) + '</div><table class="rp-table"><tbody>' + ds.map(function(id){ var d = P.docs[id];
            return '<tr><td class="rp-no">' + escapeHtml(d.no) + '</td><td><a href="' + escapeHtml(d.link) + '" target="_blank" rel="noopener">' + escapeHtml(d.name) + ' ↗</a><div class="muted small">' + escapeHtml(d.when) + '</div></td><td class="rp-by">' + escapeHtml(REC_PROC_BY[d.by] || '') + '</td></tr>'; }).join('') + '</tbody></table>';
        }).join('')
      + '<details class="rp-src"><summary>Sources (checked ' + escapeHtml(fmt(P.checked)) + ')</summary><ul>' + P.sources.map(function(s){ return '<li><a href="' + escapeHtml(s[1]) + '" target="_blank" rel="noopener">' + escapeHtml(s[0]) + ' ↗</a></li>'; }).join('') + '</ul></details>'
      + '</div></details>';
    return '<section class="rp"><div class="rp-head"><b>What can happen next</b><span class="rp-sub">' + escapeHtml(R.short) + '’s published steps. Click a row for what it means, what you can do and the forms.</span></div>' + evs + lib + '</section>';
  }
