/* DebtJet: activity.js
 * One activity feed for the whole app. Everything comes from the activity_feed database view, which joins
 * notes, the contact log, letters, statements, invoices, Xero/QuickBooks payments, charge decisions, terms
 * acceptances and case events. Each item shows where it came from (a source mark), the words in a quote
 * bracket, and days fold away. Used on the case page (full) and the History & correspondence panels (compact).
 * Partner logos are the official files in assets/logos and are never redrawn. Google logos are not used:
 * email shows an envelope and the word "Gmail" or "Outlook".
 */

  var ACT_SRC_LABEL = { debtjet: 'DebtJet', xero: 'Xero', quickbooks: 'QuickBooks', gmail: 'Gmail', outlook: 'Outlook', portal: 'Debtor portal', csv: 'Import', manual: 'Logged by hand' };
  var ACT_CH_LABEL = { phone: 'Phone call', email: 'Email', message: 'Text or chat message', sms: 'Text message', letter: 'Letter', in_person: 'In person', meeting: 'Meeting', document: 'Document', portal: 'Debtor portal', other: 'Other', note: 'Note' };
  // Filter chips, one per kind of mark, in this order.
  var ACT_MARK_LABEL = { debtjet: 'DebtJet', xero: 'Xero', quickbooks: 'QuickBooks', gmail: 'Gmail', outlook: 'Outlook', email: 'Email', phone: 'Calls', message: 'Messages', letter: 'Letters', document: 'Documents', meeting: 'Meetings', portal: 'Portal', note: 'Notes' };
  var ACT_ICON = {
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    message: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    letter: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    document: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>',
    meeting: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M15 20a4.5 4.5 0 0 1 6-4.2"/>',
    portal: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    note: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>'
  };
  var actState = {};   // per feed key: { items, src, q, limit, days, opts }

  function actSvg(k, size){
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ACT_ICON[k] || ACT_ICON.note) + '</svg>';
  }
  // Which mark an item gets: the system it came from, or for things logged by hand, how it happened.
  function actMarkKey(i){
    if(i.src === 'debtjet' || i.src === 'xero' || i.src === 'quickbooks' || i.src === 'portal') return i.src;
    if(i.src === 'gmail' || i.src === 'outlook') return i.src;
    if(i.src === 'csv') return 'document';
    var ch = i.ch === 'sms' ? 'message' : i.ch === 'in_person' ? 'meeting' : i.ch === 'other' ? 'note' : i.ch;
    return ACT_ICON[ch] ? ch : 'note';
  }
  function actMarkHtml(k, cls){
    cls = cls || 'act-mk';
    if(k === 'debtjet') return '<span class="' + cls + '" title="DebtJet"><img src="assets/brand/debtjet-mark.png" alt="DebtJet" class="act-dj"></span>';
    if(k === 'xero') return '<span class="' + cls + ' bare" title="Xero"><img src="assets/logos/xero-logo-blue.svg" alt="Xero" class="act-xero"></span>';
    if(k === 'quickbooks') return '<span class="' + cls + ' bare" title="QuickBooks"><img src="assets/logos/quickbooks-dark-text.webp" alt="QuickBooks" class="act-qb lg-light"><img src="assets/logos/quickbooks-white-text.webp" alt="QuickBooks" class="act-qb lg-dark"></span>';
    var icon = k === 'gmail' || k === 'outlook' ? 'email' : k;
    return '<span class="' + cls + '" title="' + escapeHtml(ACT_MARK_LABEL[k] || 'Note') + '">' + actSvg(icon, 16) + '</span>';
  }
  function actInvNo(id){
    if(!id) return '';
    var all = [];
    if(typeof cases !== 'undefined') cases.forEach(function(c){ all = all.concat(c.allInvoices || c.invoices || []); });
    if(typeof stmtInvoices !== 'undefined') all = all.concat(stmtInvoices);
    var f = all.filter(function(x){ return x.id === id; })[0];
    return f ? (f.invoice_number || '') : '';
  }

  // One row of the view → one item the feed can draw.
  function actNorm(r){
    var m = r.meta || {}, t = r.ref_table, i = { id: r.id, at: r.occurred_at, src: r.source, ch: r.channel, kind: r.kind, dir: r.direction, ref: t, refId: r.ref_id,
      actor: r.actor, contact: !!r.counts_as_contact, meta: m, debtor: r.debtor_id, caseId: r.case_id, invoiceId: r.invoice_id, quote: r.quote || '', tags: [], facts: [] };
    var chName = ACT_CH_LABEL[r.channel] || 'Note';
    var inv = m.invoice || actInvNo(r.invoice_id);
    if(t === 'case_events'){
      i.title = r.title || 'Update';
    } else if(t === 'case_notes'){
      var who = m.person || m.email_from || '';
      if(r.source === 'gmail' || r.source === 'outlook') i.title = 'Email' + (who ? ' from ' + who : '') + ', summarised';
      else i.title = who ? (r.direction === 'out' ? 'To ' : 'From ') + who : r.direction === 'out' ? 'From us' : r.direction === 'in' ? 'From the customer' : 'Note';  // the source label already names the channel
      if(m.category && m.category !== 'other') i.tags.push({ t: NOTE_CATEGORY_LABEL[m.category] || m.category, tone: NOTE_TONE[m.category] || '' });
      if(m.promised_date || m.promised_amount) i.facts.push('Promised' + (m.promised_amount ? ' ' + money(m.promised_amount) : '') + (m.promised_date ? ' by ' + fmt(m.promised_date) : ''));
      if(m.dispute_reason) i.facts.push('Dispute: ' + m.dispute_reason);
      if(m.email_subject) i.facts.push('Subject: ' + m.email_subject);
      if(m.ai_model) i.facts.push('AI summary, reviewed by your team. The email itself stays in ' + (ACT_SRC_LABEL[r.source] || 'your mailbox') + '.');
      i.keyPoints = m.key_points || [];
    } else if(t === 'correspondence_log'){
      i.title = (r.direction === 'in' ? 'Received' : r.direction === 'out' ? 'Sent' : 'Internal note') + (r.title ? ': ' + r.title : '');
    } else if(t === 'letters'){
      i.title = (typeof TPL_LABEL !== 'undefined' && TPL_LABEL[m.type] || 'Letter') + ' sent';
      if(m.amount != null) i.facts.push(money(m.amount) + ' owing when sent' + (m.interest ? ', including ' + money(m.interest) + ' interest' : ''));
      if(m.send_via) i.facts.push('Sent by ' + m.send_via);
    } else if(t === 'statements'){
      i.title = 'Account statement ' + (r.kind === 'statement_sent' ? 'sent' : 'prepared') + (m.number ? ' · ' + m.number : '');
      i.facts.push((m.recipient ? m.recipient + ' · ' : '') + 'amount due ' + money(m.amount) + (m.sent_to ? ' · to ' + m.sent_to : ''));
    } else if(t === 'payments'){
      i.title = 'Payment applied in ' + (ACT_SRC_LABEL[r.source] || 'your accounts') + (inv ? ' to ' + inv : '');
      i.facts.push(money(m.amount) + (m.reference ? ' · reference ' + m.reference : ''));
    } else if(t === 'invoices'){
      i.title = (inv || 'Invoice') + ' issued' + (r.source === 'xero' || r.source === 'quickbooks' ? ' in ' + ACT_SRC_LABEL[r.source] : '');
      i.facts.push(money(m.amount) + (m.due ? ' · due ' + fmt(m.due) : ''));
    } else if(t === 'invoice_charge_decisions'){
      i.title = 'Interest and fees ' + (r.kind === 'charge_waive' ? 'waived' : 'approved') + (inv ? ' on ' + inv : '');
    } else if(t === 'terms_acceptances'){
      i.title = 'Accepted ' + (m.terms || 'your terms');
      if(m.grade) i.facts.push(m.grade === 'verified' ? 'Verified' : m.grade === 'evidence' ? 'Evidence attached' : 'No evidence yet');
    } else {
      i.title = r.title || 'Update';
    }
    if(inv && t !== 'invoices' && t !== 'payments' && (i.title.indexOf(inv) < 0)) i.tags.push({ t: inv });
    i.mark = actMarkKey(i);
    return i;
  }

  function actDayKey(at){ var d = new Date(at); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function actDayLabel(key){
    var p = key.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), now = new Date();
    var today = actDayKey(now), yest = actDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    var base = d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }) + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '');
    return key === today ? 'Today, ' + base : key === yest ? 'Yesterday, ' + base : base;
  }
  function actTime(at){ return new Date(at).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }); }

  // Repeats in a row on the same day (same source, title and words) show once with ×N.
  function actGroup(items){
    var out = [];
    items.forEach(function(i){
      var last = out[out.length - 1];
      if(last && actDayKey(last.at) === actDayKey(i.at) && last.mark === i.mark && last.title === i.title && last.quote === i.quote && !i.keyPoints && last.ref === 'case_events' && i.ref === 'case_events'){ last.count++; last.firstAt = i.at; return; }
      out.push(Object.assign({}, i, { count: 1, firstAt: i.at }));
    });
    return out;
  }

  function actDaysPref(key){ try { return JSON.parse(localStorage.getItem('dj.actdays.' + key) || '{}') || {}; } catch(e){ return {}; } }
  function actSaveDays(key, days){ try { localStorage.setItem('dj.actdays.' + key, JSON.stringify(days)); } catch(e){} }

  function actQuoteHtml(text, max){
    text = String(text || '');
    if(!text) return '';
    if(text.length <= max) return escapeHtml(text).replace(/\n/g, '<br>');
    var cut = text.lastIndexOf(' ', max); if(cut < max * 0.6) cut = max;
    return escapeHtml(text.slice(0, cut)).replace(/\n/g, '<br>') + '<span class="act-rest" hidden>' + escapeHtml(text.slice(cut)).replace(/\n/g, '<br>') + '</span>'
      + ' <button type="button" class="act-dots" data-act-more aria-label="Show the rest">···</button>';
  }

  function actItemHtml(i, o){
    if(o.replace){ var r = o.replace(i); if(r) return r; }
    var span = i.count > 1 ? (fmt(i.firstAt) !== fmt(i.at) ? fmt(i.firstAt) + ' – ' + fmt(i.at) : actTime(i.firstAt) + ' – ' + actTime(i.at)) : actTime(i.at);
    var dname = o.debtorName && i.debtor ? o.debtorName(i.debtor) : '';
    var srcName = i.mark === 'debtjet' || i.mark === 'xero' || i.mark === 'quickbooks' || i.mark === 'gmail' || i.mark === 'outlook' || i.mark === 'portal' ? ACT_SRC_LABEL[i.mark] : (ACT_CH_LABEL[i.ch] || 'Note');
    var inner = (i.quote ? actQuoteHtml(i.quote, o.compact ? 160 : 320) : '')
      + ((i.keyPoints || []).length ? '<ul class="act-kp">' + i.keyPoints.map(function(k){ return '<li>' + escapeHtml(k) + '</li>'; }).join('') + '</ul>' : '')
      + (i.facts.length ? '<div class="act-facts">' + i.facts.map(function(f){ return '<div>' + escapeHtml(f) + '</div>'; }).join('') + '</div>' : '');
    return '<li class="act-ev' + (i.tags.some(function(t){ return t.tone === 'crit'; }) ? ' crit' : '') + '" data-act-id="' + escapeHtml(i.id) + '">'
      + actMarkHtml(i.mark)
      + '<div class="act-main"><div class="act-hd"><span class="act-src">' + escapeHtml(srcName) + '</span><b class="act-title">' + escapeHtml(i.title) + '</b>'
        + (i.count > 1 ? '<span class="act-times" title="' + i.count + ' times in a row">×' + i.count + '</span>' : '')
        + i.tags.map(function(t){ return '<span class="act-tag' + (t.tone ? ' ' + t.tone : '') + '">' + escapeHtml(t.t) + '</span>'; }).join('')
        + (i.contact ? '<span class="act-tag dim" title="Counts towards the ACCC/ASIC contact limits">counts as contact</span>' : '')
        + (dname ? '<span class="act-who">' + escapeHtml(dname) + '</span>' : '')
        + '<span class="act-tm">' + escapeHtml(span) + '</span></div>'
        + (inner ? '<div class="act-q">' + inner + '</div>' : '')
        + (o.extra ? o.extra(i) : '')
      + '</div></li>';
  }

  function actFiltered(st){
    var q = (st.q || '').toLowerCase();
    return st.items.filter(function(i){
      if(st.src && i.mark !== st.src) return false;
      if(!q) return true;
      return [i.title, i.quote, i.facts.join(' '), i.tags.map(function(t){ return t.t; }).join(' '), (i.keyPoints || []).join(' '), ACT_MARK_LABEL[i.mark], st.opts.debtorName && i.debtor ? st.opts.debtorName(i.debtor) : ''].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function actListHtml(key){
    var st = actState[key], o = st.opts;
    var shown = actGroup(actFiltered(st));
    if(!shown.length) return '<p class="empty-note">' + (st.items.length ? 'Nothing matches.' : (o.empty || 'Nothing here yet.')) + '</p>';
    var days = [], byDay = {};
    shown.slice(0, st.limit).forEach(function(i){ var k = actDayKey(i.at); if(!byDay[k]){ byDay[k] = []; days.push(k); } byDay[k].push(i); });
    var filtering = !!(st.src || st.q);
    return days.map(function(k, n){
      var list = byDay[k], open = filtering ? true : (k in st.days ? st.days[k] : n < 3);
      var marks = []; list.forEach(function(i){ var l = ACT_MARK_LABEL[i.mark]; if(marks.indexOf(l) < 0) marks.push(l); });
      var cnt = list.reduce(function(s, i){ return s + i.count; }, 0);
      return '<details class="act-day" data-act-day="' + k + '"' + (open ? ' open' : '') + '><summary><span class="act-tri" aria-hidden="true"></span>' + escapeHtml(actDayLabel(k))
        + '<span class="act-n">' + cnt + ' event' + (cnt === 1 ? '' : 's') + ' · ' + escapeHtml(marks.join(', ')) + '</span></summary>'
        + '<ul class="act-evs">' + list.map(function(i){ return actItemHtml(i, o); }).join('') + '</ul></details>';
    }).join('')
    + (shown.length > st.limit ? '<button type="button" class="linkbtn act-more" data-act-showmore>Show older (' + (shown.length - st.limit) + ')</button>' : '');
  }

  // The whole feed: filter chips by source, a search box, then the days.
  // opts: { compact, empty, extra(item) → html, replace(item) → html or '', debtorName(id) }
  function actFeedHtml(key, items, opts){
    var prev = actState[key] || {};
    var st = actState[key] = { items: items || [], src: prev.src || '', q: prev.q || '', limit: prev.limit || 80, days: prev.days || actDaysPref(key), opts: opts || {} };
    if(st.src && !st.items.some(function(i){ return i.mark === st.src; })) st.src = '';
    var counts = {}; st.items.forEach(function(i){ counts[i.mark] = (counts[i.mark] || 0) + 1; });
    var order = Object.keys(ACT_MARK_LABEL).filter(function(k){ return counts[k]; });
    var chips = st.items.length > 2 && order.length > 1 ? '<div class="act-chips" role="group" aria-label="Show activity from">'
      + '<button type="button" class="act-chip' + (!st.src ? ' on' : '') + '" data-act-src="" aria-pressed="' + !st.src + '">All <span>' + st.items.length + '</span></button>'
      + order.map(function(k){ return '<button type="button" class="act-chip' + (st.src === k ? ' on' : '') + '" data-act-src="' + k + '" aria-pressed="' + (st.src === k) + '">' + actMarkHtml(k, 'act-cmk') + escapeHtml(ACT_MARK_LABEL[k]) + ' <span>' + counts[k] + '</span></button>'; }).join('')
      + '</div>' : '';
    var nDays = {}; st.items.forEach(function(i){ nDays[actDayKey(i.at)] = 1; });
    var fold = Object.keys(nDays).length > 1 ? '<span class="act-fold"><button type="button" class="linkish" data-act-all="1">Open all</button><button type="button" class="linkish" data-act-all="0">Fold all</button></span>' : '';
    var search = st.items.length > 3 ? '<input type="search" class="act-search" data-act-q placeholder="Search activity" aria-label="Search activity" value="' + escapeHtml(st.q) + '">' : '';
    return '<div class="act-feed' + (st.opts.compact ? ' compact' : '') + '" data-act-feed="' + escapeHtml(key) + '">'
      + (chips || search || fold ? '<div class="act-tools">' + chips + search + fold + '</div>' : '')
      + '<div class="act-list">' + actListHtml(key) + '</div></div>';
  }
  function actRefreshList(key){
    var box = document.querySelector('[data-act-feed="' + key + '"] .act-list');
    if(box) box.innerHTML = actListHtml(key);
  }

  // Load the feed for a case (its own items plus the customer's account-wide ones) or for a set of customers.
  async function actLoad(scope){
    var q = sb.from('activity_feed').select('*');
    if(scope.caseId) q = q.or('case_id.eq.' + scope.caseId + (scope.debtorId ? ',debtor_id.eq.' + scope.debtorId : ''));
    else q = q.in('debtor_id', scope.debtorIds || []);
    var r = await q.order('occurred_at', { ascending: false }).limit(scope.limit || 500);
    if(r.error) return { items: [], error: r.error };
    var items = (r.data || []).filter(function(x){ return x.occurred_at; }).map(actNorm);
    items.sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); });
    return { items: items };
  }

  // One set of listeners for every feed on the page.
  (function(){
    function keyOf(el){ var f = el.closest && el.closest('[data-act-feed]'); return f ? f.getAttribute('data-act-feed') : null; }
    document.addEventListener('click', function(e){
      var t = e.target, b, key;
      if(!t.closest) return;
      if((b = t.closest('[data-act-src]')) && (key = keyOf(b)) && actState[key]){
        actState[key].src = b.getAttribute('data-act-src');
        Array.prototype.forEach.call(b.parentNode.querySelectorAll('[data-act-src]'), function(x){ var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        actRefreshList(key); return;
      }
      if((b = t.closest('[data-act-more]'))){ var q = b.parentNode, rest = q.querySelector('.act-rest'); if(rest) rest.hidden = false; b.remove(); return; }
      if((b = t.closest('[data-act-all]')) && (key = keyOf(b)) && actState[key]){
        // Open or fold every day shown. Each day's toggle event saves the choice (except while filtering).
        var open = b.getAttribute('data-act-all') === '1';
        Array.prototype.forEach.call(document.querySelectorAll('[data-act-feed="' + key + '"] details.act-day'), function(d){ d.open = open; });
        return;
      }
      if((b = t.closest('[data-act-showmore]')) && (key = keyOf(b)) && actState[key]){ actState[key].limit += 80; actRefreshList(key); }
    });
    document.addEventListener('input', function(e){
      var t = e.target, key;
      if(!t.matches || !t.matches('[data-act-q]') || !(key = keyOf(t)) || !actState[key]) return;
      actState[key].q = t.value; actRefreshList(key);
    });
    // Remember which days are folded. 'toggle' doesn't bubble, so listen in the capture phase.
    document.addEventListener('toggle', function(e){
      var d = e.target, key;
      if(!d.matches || !d.matches('details.act-day') || !(key = keyOf(d)) || !actState[key]) return;
      var st = actState[key]; if(st.src || st.q) return;
      st.days[d.getAttribute('data-act-day')] = d.open; actSaveDays(key, st.days);
    }, true);
  })();
