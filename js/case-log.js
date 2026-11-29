  /* ---------- Case detail: payments and the notes & contact log ---------- */
  // Payments logged by hand (Xero payments arrive by sync and stay read-only), and notes from any channel:
  // calls, emails from addresses that aren't connected, text or chat messages, letters, meetings and documents.

  var PAY_METHOD = { bank_transfer: 'Bank transfer', card: 'Card', bpay: 'BPAY', cash: 'Cash', cheque: 'Cheque', other: 'Other', manual: 'Logged by hand' };
  var NOTE_CHANNEL = { phone: 'Phone call', email: 'Email', message: 'Text or chat message', letter: 'Letter or post', in_person: 'In person', meeting: 'Meeting', document: 'Document', other: 'Other' };
  var NOTE_CHANNEL_HINT = { email: 'From an address that isn’t connected to DebtJet', message: 'SMS or a chat app', document: 'A document with useful information (attach it below)' };
  var clState = { caseId: null, payments: [], notes: [], noteForm: null, noteQ: '', noteCh: '', payOpen: false };

  function clMoneyIn(v){ var s = String(v == null ? '' : v).replace(/[$,\s]/g, ''); if(!/^\d+(\.\d{1,2})?$/.test(s)) return NaN; return r2(Number(s)); }
  function clFileSize(n){ n = Number(n) || 0; return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function clText(s){ return escapeHtml(s || '').replace(/\n/g, '<br>'); }
  function clLocalInput(d){ var x = d ? new Date(d) : new Date(); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); }

  async function caseLogLoad(c){
    clState.caseId = c.id;
    var p = await sb.from('payments').select('*, invoice:invoices(invoice_number)').eq('case_id', c.id).order('paid_at', { ascending: false });
    clState.payments = (p.data || []).filter(function(x){ return !x.case_id || x.case_id === c.id; });
  }

  /* ----- Payments ----- */
  function caseInvOptions(c){
    var inv = (c.invoices || []).slice().sort(function(a, b){ return String(a.due_date || '').localeCompare(String(b.due_date || '')); });
    var opts = inv.length > 1 ? '<option value="">Oldest first, spread across invoices</option>' : '';
    return opts + inv.map(function(i){ return '<option value="' + escapeHtml(i.id) + '">' + escapeHtml(i.invoice_number || 'Invoice') + ' · ' + money(i.outstanding) + ' owing' + (i.source === 'xero' ? ' (in Xero)' : '') + '</option>'; }).join('');
  }
  function casePaymentsHtml(c){
    var pays = clState.payments, today = new Date().toISOString().slice(0, 10);
    var open = (c.invoices || []).length > 0, anyXero = (c.invoices || []).some(function(i){ return i.source === 'xero'; });
    var form = '<div class="cl-form" data-pay-form' + (clState.payOpen ? '' : ' hidden') + '>'
      + '<div class="cl-grid">'
        + '<label>Amount<input type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" data-pf="amount"></label>'
        + '<label>Date paid<input type="date" max="' + today + '" value="' + today + '" data-pf="date"></label>'
        + '<label>How it was paid<select data-pf="method">' + ['bank_transfer','card','bpay','cash','cheque','other'].map(function(k){ return '<option value="' + k + '">' + PAY_METHOD[k] + '</option>'; }).join('') + '</select></label>'
        + '<label class="cl-wide">Apply to<select data-pf="invoice">' + caseInvOptions(c) + '</select></label>'
        + '<label>Reference <span class="muted">(optional)</span><input type="text" maxlength="100" placeholder="e.g. bank reference" data-pf="ref"></label>'
        + '<label class="cl-wide">Note <span class="muted">(optional)</span><input type="text" maxlength="500" data-pf="note"></label>'
      + '</div>'
      + (anyXero ? '<p class="cl-hint">Invoices from Xero: record the payment in Xero instead. It comes across on the next sync.</p>' : '')
      + '<div class="cl-actions"><button class="btn primary" data-pay-save>Record payment</button><button class="btn ghost" data-pay-cancel>Cancel</button></div>'
      + '</div>';
    var list = pays.length ? '<table class="cl-pays"><thead><tr><th scope="col">Date</th><th scope="col">Invoice</th><th scope="col">How</th><th scope="col" class="num">Amount</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>'
      + pays.map(function(p){
          var xero = p.source === 'xero';
          var invNo = (p.invoice && p.invoice.invoice_number) || ((c.allInvoices || []).filter(function(i){ return i.id === p.invoice_id; })[0] || {}).invoice_number;
          return '<tr><td>' + fmt(p.paid_at) + '</td><td>' + escapeHtml(invNo || '—') + '</td>'
            + '<td>' + escapeHtml(xero ? 'From Xero' : (PAY_METHOD[p.method] || p.method || 'Logged by hand')) + (p.reference ? '<div class="cl-sub">Ref ' + escapeHtml(p.reference) + '</div>' : '') + (p.note ? '<div class="cl-sub">' + escapeHtml(p.note) + '</div>' : '') + '</td>'
            + '<td class="num">' + money(p.amount) + '</td>'
            + '<td class="cl-row-act">' + (xero ? '<span class="cl-sub" title="Change it in Xero">In Xero</span>' : '<button class="linkish" data-pay-rm="' + escapeHtml(p.id) + '">Remove</button>') + '</td></tr>';
        }).join('') + '</tbody></table>'
      : '<p class="empty-note">No payments recorded yet.</p>';
    return '<section class="cl-sec" id="casePayments"><div class="cl-head"><h3>Payments</h3>'
      + (open ? '<button class="btn sm" data-pay-open' + (clState.payOpen ? ' hidden' : '') + '>Record a payment</button>' : '') + '</div>'
      + '<p class="cl-hint">For payments made outside your accounting app. Payments made in Xero come across on their own.</p>'
      + form + list + '</section>';
  }

  // Splits a payment over invoices: one chosen invoice, or oldest first.
  function casePlanPayment(c, amt, invId){
    var inv = (c.invoices || []).filter(function(i){ return i.source !== 'xero' && (!invId || i.id === invId); })
      .sort(function(a, b){ return String(a.due_date || '').localeCompare(String(b.due_date || '')); });
    var left = amt, parts = [];
    inv.forEach(function(i){ if(left <= 0.004) return; var a = r2(Math.min(left, i.outstanding)); if(a > 0){ parts.push({ invoice: i, amount: a }); left = r2(left - a); } });
    return { parts: parts, left: left, owing: r2(inv.reduce(function(s, i){ return s + i.outstanding; }, 0)), xeroOnly: !inv.length && (c.invoices || []).length > 0 };
  }

  async function caseRecordPayment(c, box){
    var g = function(k){ return box.querySelector('[data-pf="' + k + '"]'); };
    var amt = clMoneyIn(g('amount').value), day = g('date').value, invId = g('invoice').value;
    var chosen = invId ? (c.invoices || []).filter(function(i){ return i.id === invId; })[0] : null;
    if(!(amt > 0)){ toast('Enter the amount paid, for example 1500 or 1,500.00.'); g('amount').focus(); return; }
    if(!day){ toast('Choose the date it was paid.'); return; }
    if(day > new Date().toISOString().slice(0, 10)){ toast('The date paid can’t be in the future.'); return; }
    if(chosen && chosen.source === 'xero'){ toast('That invoice is in Xero. Record the payment in Xero; it comes across on the next sync.'); return; }
    var plan = casePlanPayment(c, amt, invId);
    if(plan.xeroOnly){ toast('These invoices are in Xero. Record the payment in Xero; it comes across on the next sync.'); return; }
    if(plan.left > 0.004){ toast('That’s more than is owing (' + money(plan.owing) + (chosen ? ' on ' + (chosen.invoice_number || 'this invoice') : '') + '). Enter up to ' + money(plan.owing) + '.'); return; }
    var btn = box.querySelector('[data-pay-save]'); btn.disabled = true;
    var rows = plan.parts.map(function(p){ return { org_id: currentOrg.id, case_id: c.id, invoice_id: p.invoice.id, amount: p.amount, paid_at: day, method: g('method').value, source: 'manual', reference: g('ref').value.trim() || null, note: g('note').value.trim() || null, created_by: session.user.id }; });
    var r = await sb.from('payments').insert(rows);
    if(r.error){ btn.disabled = false; toast('Could not record the payment: ' + r.error.message); return; }
    var where = plan.parts.map(function(p){ return (p.invoice.invoice_number || 'invoice') + ' ' + money(p.amount); }).join(', ');
    await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: c.id, event_type: 'payment_logged', title: 'Payment recorded: ' + money(amt), body: (PAY_METHOD[g('method').value] || '') + ' on ' + fmt(day) + ' · applied to ' + where, created_by: session.user.id });
    var allOwing = r2((c.invoices || []).reduce(function(s, i){ return s + i.outstanding; }, 0));
    if(r2(allOwing - amt) <= 0.004 && !caseDone(c.status)){
      await sb.from('cases').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', c.id);
      await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: c.id, event_type: 'resolved', title: 'Status: Paid in full', body: 'All invoices on this case are paid.', created_by: session.user.id });
    }
    clState.payOpen = false;
    toast('Payment of ' + money(amt) + ' recorded.');
    await caseLogRefresh(c.id);
  }

  async function caseRemovePayment(c, id){
    var p = clState.payments.filter(function(x){ return x.id === id; })[0]; if(!p) return;
    var r = await sb.from('payments').delete().eq('id', id);
    if(r.error){ toast('Could not remove it: ' + r.error.message); return; }
    await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: c.id, event_type: 'payment_removed', title: 'Payment removed: ' + money(p.amount), body: 'Recorded for ' + fmt(p.paid_at) + ((p.invoice && p.invoice.invoice_number) ? ' on ' + p.invoice.invoice_number : '') + '.', created_by: session.user.id });
    if(caseDone(c.status) && c.status === 'resolved') await sb.from('cases').update({ status: 'new', resolved_at: null }).eq('id', c.id);
    await caseLogRefresh(c.id);
    toastUndo('Payment of ' + money(p.amount) + ' removed.', async function(){
      var back = { org_id: p.org_id, case_id: p.case_id, invoice_id: p.invoice_id, amount: p.amount, paid_at: p.paid_at, method: p.method, source: 'manual', reference: p.reference || null, note: p.note || null, created_by: session.user.id };
      var u = await sb.from('payments').insert(back);
      if(u.error){ toast('Could not put it back: ' + u.error.message); return; }
      await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: c.id, event_type: 'payment_logged', title: 'Payment put back: ' + money(p.amount), body: 'Removal undone.', created_by: session.user.id });
      await caseLogRefresh(c.id);
    });
  }

  /* ----- Notes & contact log ----- */
  function caseNoteFormHtml(c, n){
    n = n || {}; var people = [];
    if(c.debtor.contact_name) people.push(c.debtor.contact_name);
    (ccContacts[c.debtor.id] || []).forEach(function(p){ if(p.name && people.indexOf(p.name) < 0) people.push(p.name); });
    var ch = n.channel || 'phone';
    var sel = function(map, v){ return Object.keys(map).map(function(k){ return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + escapeHtml(map[k]) + '</option>'; }).join(''); };
    var cats = { other: 'General note', promise_to_pay: 'Promise to pay', payment_plan_request: 'Asked for a payment plan', payment_made: 'Says they’ve paid', dispute: 'Disputes the amount', hardship: 'Hardship', reminder_ack: 'Acknowledged', contact_change: 'New contact details' };
    return '<div class="cl-form" data-note-form="' + escapeHtml(n.id || '') + '">'
      + '<div class="cl-grid">'
        + '<label>How<select data-nf="channel">' + sel(NOTE_CHANNEL, ch) + '</select></label>'
        + '<label>Direction<select data-nf="direction"><option value="in"' + (n.direction !== 'out' ? ' selected' : '') + '>From the customer</option><option value="out"' + (n.direction === 'out' ? ' selected' : '') + '>From us</option></select></label>'
        + '<label>When<input type="datetime-local" data-nf="when" value="' + clLocalInput(n.occurred_at) + '"></label>'
        + '<label>Who <span class="muted">(optional)</span><input type="text" maxlength="200" list="clPeople" data-nf="person" value="' + escapeHtml(n.contact_person || '') + '" placeholder="Name, number or email"><datalist id="clPeople">' + people.map(function(p){ return '<option value="' + escapeHtml(p) + '">'; }).join('') + '</datalist></label>'
        + '<label>What it’s about<select data-nf="category">' + sel(cats, n.category || 'other') + '</select></label>'
        + '<label>Invoice<select data-nf="invoice"><option value="">Whole account</option>' + (c.allInvoices || c.invoices || []).map(function(i){ return '<option value="' + escapeHtml(i.id) + '"' + (i.id === n.invoice_id ? ' selected' : '') + '>' + escapeHtml(i.invoice_number || 'Invoice') + '</option>'; }).join('') + '</select></label>'
        + '<label data-nf-promise>Promised by<input type="date" data-nf="pdate" value="' + escapeHtml(n.promised_date || '') + '"></label>'
        + '<label data-nf-promise>Amount promised<input type="text" inputmode="decimal" data-nf="pamount" value="' + (n.promised_amount != null ? escapeHtml(String(n.promised_amount)) : '') + '" placeholder="0.00"></label>'
        + '<label class="cl-full">Note<textarea rows="5" maxlength="5000" data-nf="text" placeholder="What was said or what the document shows. Stick to the facts.">' + escapeHtml(n.summary || '') + '</textarea></label>'
        + '<div class="cl-full cl-file"><span class="cl-k">File <span class="muted">(optional, up to 10 MB)</span></span>'
          + (n.file_name ? '<span data-nf-current>' + escapeHtml(n.file_name) + ' <label class="cl-inline"><input type="checkbox" data-nf="dropfile"> Remove file</label></span>' : '')
          + '<input type="file" data-nf="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.txt,.csv,.eml,.msg,.doc,.docx,.xls,.xlsx"></div>'
      + '</div>'
      + '<p class="cl-hint" data-nf-hint>' + escapeHtml(NOTE_CHANNEL_HINT[ch] || '') + '</p>'
      + '<div class="cl-actions"><button class="btn primary" data-note-save>' + (n.id ? 'Save changes' : 'Add note') + '</button><button class="btn ghost" data-note-cancel>Cancel</button></div>'
      + '</div>';
  }
  function caseNoteItemHtml(n){
    var manual = !n.source || n.source === 'manual';
    var ch = n.channel ? NOTE_CHANNEL[n.channel] : (n.source === 'gmail' ? 'Email (Gmail)' : n.source === 'outlook' ? 'Email (Outlook)' : n.source === 'chrome_extension' ? 'Email' : 'Note');
    var who = n.contact_person ? (n.direction === 'out' ? 'to ' : 'from ') + n.contact_person : (n.email_from ? 'from ' + n.email_from : (n.direction === 'out' ? 'from us' : ''));
    var facts = [];
    if(n.promised_date || n.promised_amount) facts.push('Promised' + (n.promised_amount ? ' ' + money(n.promised_amount) : '') + (n.promised_date ? ' by ' + fmt(n.promised_date) : ''));
    if(n.dispute_reason) facts.push('Dispute: ' + n.dispute_reason);
    if(n.suggested_action) facts.push('Next step: ' + n.suggested_action);
    var tag = n.invoice && n.invoice.invoice_number ? n.invoice.invoice_number : '';
    return '<li class="cl-note tone-' + (NOTE_TONE[n.category] || 'ok') + '">'
      + '<div class="cl-note-top"><span class="cl-ch">' + escapeHtml(ch) + '</span>' + (who ? '<span class="cl-who">' + escapeHtml(who) + '</span>' : '')
        + '<span class="cl-when">' + fmtDateTime(n.occurred_at) + '</span></div>'
      + '<div class="cl-tags">' + (n.category && n.category !== 'other' ? '<span class="cl-tag cat">' + escapeHtml(NOTE_CATEGORY_LABEL[n.category] || n.category) + '</span>' : '') + (tag ? '<span class="cl-tag">' + escapeHtml(tag) + '</span>' : '') + (n.ai_model ? '<span class="cl-tag dim">AI summary, reviewed</span>' : '') + '</div>'
      + '<div class="cl-text">' + clText(n.summary) + '</div>'
      + ((n.key_points || []).length ? '<ul class="key-points">' + n.key_points.map(function(k){ return '<li>' + escapeHtml(k) + '</li>'; }).join('') + '</ul>' : '')
      + (facts.length ? '<div class="note-facts">' + facts.map(function(f){ return '<div>' + escapeHtml(f) + '</div>'; }).join('') + '</div>' : '')
      + (n.email_subject ? '<div class="cl-sub">Subject: ' + escapeHtml(n.email_subject) + '</div>' : '')
      + (n.file_path ? '<div class="cl-file-row"><button class="linkish" data-note-file="' + escapeHtml(n.id) + '">' + escapeHtml(n.file_name || 'Attached file') + '</button>' + (n.file_size ? ' <span class="cl-sub">' + clFileSize(n.file_size) + '</span>' : '') + '</div>' : '')
      + (manual ? '<div class="cl-note-act"><button class="linkish" data-note-edit="' + escapeHtml(n.id) + '">Edit</button><button class="linkish" data-note-rm="' + escapeHtml(n.id) + '">Remove</button></div>' : '')
      + '</li>';
  }
  function caseNotesHtml(c){
    var q = clState.noteQ.toLowerCase(), chf = clState.noteCh;
    var chOf = function(n){ return n.channel || (n.source && n.source !== 'manual' ? 'email' : 'other'); };
    var shown = clState.notes.filter(function(n){
      if(chf && chOf(n) !== chf) return false;
      if(!q) return true;
      return [n.summary, n.contact_person, n.email_from, n.email_subject, n.file_name, n.invoice && n.invoice.invoice_number, NOTE_CATEGORY_LABEL[n.category]].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var present = {}; clState.notes.forEach(function(n){ present[chOf(n)] = (present[chOf(n)] || 0) + 1; });
    var filters = clState.notes.length > 3 ? '<div class="cl-filters"><input type="search" placeholder="Search notes" value="' + escapeHtml(clState.noteQ) + '" data-note-q aria-label="Search notes">'
      + '<select data-note-ch aria-label="Show notes from"><option value="">All (' + clState.notes.length + ')</option>' + Object.keys(NOTE_CHANNEL).filter(function(k){ return present[k]; }).map(function(k){ return '<option value="' + k + '"' + (k === chf ? ' selected' : '') + '>' + escapeHtml(NOTE_CHANNEL[k]) + ' (' + present[k] + ')</option>'; }).join('') + '</select></div>' : '';
    return '<section class="cl-sec" id="caseNotes"><div class="cl-head"><h3>Notes and contact log</h3>' + (clState.noteForm === null ? '<button class="btn sm" data-note-new>Add a note</button>' : '') + '</div>'
      + '<p class="cl-hint">Log calls, emails from addresses that aren’t connected, text or chat messages, letters, meetings and documents. Emails summarised in Gmail appear here too.</p>'
      + (clState.noteForm !== null && !clState.noteForm.id ? caseNoteFormHtml(c, {}) : '')
      + filters
      + (shown.length ? '<ul class="cl-notes">' + shown.map(function(n){ return clState.noteForm && clState.noteForm.id === n.id ? '<li class="cl-note editing">' + caseNoteFormHtml(c, n) + '</li>' : caseNoteItemHtml(n); }).join('') + '</ul>'
        : '<p class="empty-note">' + (clState.notes.length ? 'No notes match.' : 'No notes yet.') + '</p>')
      + '</section>';
  }

  async function caseSaveNote(c, box){
    var g = function(k){ return box.querySelector('[data-nf="' + k + '"]'); };
    var id = box.getAttribute('data-note-form') || null, old = id ? clState.notes.filter(function(n){ return n.id === id; })[0] : null;
    var text = g('text').value.trim(), cat = g('category').value;
    if(!text){ toast('Write the note first.'); g('text').focus(); return; }
    var pAmt = g('pamount').value.trim() ? clMoneyIn(g('pamount').value) : null;
    if(pAmt !== null && !(pAmt > 0)){ toast('Enter the promised amount as a number, for example 500.'); return; }
    var when = g('when').value ? new Date(g('when').value).toISOString() : new Date().toISOString();
    var row = { channel: g('channel').value, direction: g('direction').value, contact_person: g('person').value.trim() || null, occurred_at: when, category: cat,
      invoice_id: g('invoice').value || null, summary: text.slice(0, 5000), promised_date: cat === 'promise_to_pay' ? (g('pdate').value || null) : null, promised_amount: cat === 'promise_to_pay' ? pAmt : null };
    var file = g('file').files && g('file').files[0];
    if(file && file.size > 10485760){ toast('That file is over 10 MB.'); return; }
    var btn = box.querySelector('[data-note-save]'); btn.disabled = true;
    var oldPath = old && old.file_path;
    if(file){
      var safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-120);
      var path = currentOrg.id + '/' + c.id + '/' + Math.random().toString(36).slice(2, 10) + '-' + safe;
      var up = await sb.storage.from('case-files').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if(up.error){ btn.disabled = false; toast('Could not upload the file: ' + up.error.message); return; }
      Object.assign(row, { file_path: path, file_name: file.name.slice(0, 255), file_mime: (file.type || '').slice(0, 120) || null, file_size: file.size });
    } else if(old && g('dropfile') && g('dropfile').checked){
      Object.assign(row, { file_path: null, file_name: null, file_mime: null, file_size: null });
    }
    var r;
    if(old){ row.updated_at = new Date().toISOString(); r = await sb.from('case_notes').update(row).eq('id', id); }
    else { Object.assign(row, { org_id: currentOrg.id, case_id: c.id, debtor_id: c.debtor.id, source: 'manual', created_by: session.user.id }); r = await sb.from('case_notes').insert(row); }
    if(r.error){ btn.disabled = false; toast('Could not save the note: ' + r.error.message); return; }
    if(oldPath && (file || row.file_path === null)) await sb.storage.from('case-files').remove([oldPath]);
    if(!old) await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: c.id, event_type: 'note_added', title: 'Note: ' + NOTE_CHANNEL[row.channel] + (row.contact_person ? (row.direction === 'out' ? ' to ' : ' from ') + row.contact_person : ''), body: text.slice(0, 140) + (text.length > 140 ? '…' : ''), occurred_at: when, created_by: session.user.id });
    clState.noteForm = null;
    toast(old ? 'Note updated.' : 'Note added.');
    await caseLogRefresh(c.id);
  }

  async function caseRemoveNote(c, id){
    var n = clState.notes.filter(function(x){ return x.id === id; })[0]; if(!n) return;
    var r = await sb.from('case_notes').delete().eq('id', id);
    if(r.error){ toast('Could not remove it: ' + r.error.message); return; }
    var fileGone = false;
    var t = setTimeout(function(){ if(n.file_path){ fileGone = true; sb.storage.from('case-files').remove([n.file_path]); } }, 7000);
    await caseLogRefresh(c.id);
    toastUndo('Note removed.', async function(){
      clearTimeout(t);
      var back = {}; Object.keys(n).forEach(function(k){ if(k !== 'invoice' && k !== 'id') back[k] = n[k]; });
      if(fileGone) Object.assign(back, { file_path: null, file_name: null, file_mime: null, file_size: null });
      var u = await sb.from('case_notes').insert(back);
      if(u.error){ toast('Could not put it back: ' + u.error.message); return; }
      await caseLogRefresh(c.id);
    });
  }

  async function caseOpenNoteFile(id){
    var n = clState.notes.filter(function(x){ return x.id === id; })[0]; if(!n || !n.file_path) return;
    var w = window.open('', '_blank');
    var su = await sb.storage.from('case-files').createSignedUrl(n.file_path, 300);
    if(su.error || !su.data){ if(w) w.close(); toast('Could not open the file.'); return; }
    if(w) w.location = su.data.signedUrl; else window.location.href = su.data.signedUrl;
  }

  function caseLogRender(c){
    var p = document.getElementById('casePaymentsBox'), nb = document.getElementById('caseNotesBox');
    if(p) p.innerHTML = casePaymentsHtml(c);
    if(nb) nb.innerHTML = caseNotesHtml(c);
    var nf = nb && nb.querySelector('[data-note-form]');
    if(nf) caseNoteFormSync(nf);
  }
  function caseNoteFormSync(nf){
    var cat = nf.querySelector('[data-nf="category"]').value, ch = nf.querySelector('[data-nf="channel"]').value;
    Array.prototype.forEach.call(nf.querySelectorAll('[data-nf-promise]'), function(el){ el.hidden = cat !== 'promise_to_pay'; });
    nf.querySelector('[data-nf-hint]').textContent = NOTE_CHANNEL_HINT[ch] || '';
  }
  // Reload cases (balances), then re-open the case page so the summary and lists agree.
  async function caseLogRefresh(caseId){
    await loadCases(); renderDashboard(); renderCasesTable(currentCaseFilter || 'all');
    await openCase(caseId);
  }
  function caseLogMount(c, notes){
    clState.notes = notes || [];
    if(clState.caseId !== c.id){ clState.noteForm = null; clState.noteQ = ''; clState.noteCh = ''; clState.payOpen = false; }
    clState.caseId = c.id;
    caseLogRender(c);
    var root = document.getElementById('detailView');
    if(root.__clWired) return; root.__clWired = true;
    root.addEventListener('click', function(e){
      var t = e.target, b, cc = cases.filter(function(x){ return x.id === clState.caseId; })[0]; if(!cc || !t.closest) return;
      if(t.closest('[data-pay-open]')){ clState.payOpen = true; caseLogRender(cc); var a = root.querySelector('[data-pf="amount"]'); if(a) a.focus(); return; }
      if(t.closest('[data-pay-cancel]')){ clState.payOpen = false; caseLogRender(cc); return; }
      if(t.closest('[data-pay-save]')){ caseRecordPayment(cc, t.closest('[data-pay-form]')); return; }
      if((b = t.closest('[data-pay-rm]'))){ caseRemovePayment(cc, b.getAttribute('data-pay-rm')); return; }
      if(t.closest('[data-note-new]')){ clState.noteForm = {}; caseLogRender(cc); var x = root.querySelector('[data-nf="text"]'); if(x) x.focus(); return; }
      if(t.closest('[data-note-cancel]')){ clState.noteForm = null; caseLogRender(cc); return; }
      if(t.closest('[data-note-save]')){ caseSaveNote(cc, t.closest('[data-note-form]')); return; }
      if((b = t.closest('[data-note-edit]'))){ clState.noteForm = { id: b.getAttribute('data-note-edit') }; caseLogRender(cc); return; }
      if((b = t.closest('[data-note-rm]'))){ caseRemoveNote(cc, b.getAttribute('data-note-rm')); return; }
      if((b = t.closest('[data-note-file]'))){ caseOpenNoteFile(b.getAttribute('data-note-file')); return; }
    });
    root.addEventListener('change', function(e){
      var nf = e.target.closest && e.target.closest('[data-note-form]');
      if(nf && (e.target.matches('[data-nf="category"]') || e.target.matches('[data-nf="channel"]'))) caseNoteFormSync(nf);
      if(e.target.matches && e.target.matches('[data-note-ch]')){ clState.noteCh = e.target.value; var cc = cases.filter(function(x){ return x.id === clState.caseId; })[0]; if(cc) caseLogRender(cc); }
    });
    root.addEventListener('input', function(e){
      if(!e.target.matches || !e.target.matches('[data-note-q]')) return;
      clState.noteQ = e.target.value; var cc = cases.filter(function(x){ return x.id === clState.caseId; })[0]; if(!cc) return;
      var pos = e.target.selectionStart; caseLogRender(cc); var q = root.querySelector('[data-note-q]'); if(q){ q.focus(); q.setSelectionRange(pos, pos); }
    });
  }
