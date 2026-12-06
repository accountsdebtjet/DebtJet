/* DebtJet: dashboard.js
 * The dashboard: the date as the heading, Overdue and Next 30 days beside it, then a timeline of open invoices
 * down the page: oldest debts at the top, a sun for Today, then what falls due. Bands are coloured by timing,
 * 4 bands or an expanded 8 (saved per device). Two views: By customer (a customer appears in every band they
 * have invoices in, with just that part) and By invoice. Tiles are small and flip over when clicked to show the
 * detail and "Open case". A band with more than DASH_COMPACT_AT items shows compact rows instead of tiles.
 * Each band folds (remembered per device); one button folds or opens them all.
 * Loaded by index.html after cases.js; see js/README.md.
 */

  var DASH_COMPACT_AT = 20;
  function dashPref(k, d){ try { var v = localStorage.getItem('dj.dash.' + k); return v === null ? d : v; } catch(e){ return d; } }
  function dashSetPref(k, v){ try { localStorage.setItem('dj.dash.' + k, v); } catch(e){} }
  var dashMode = dashPref('mode', 'customer') === 'invoice' ? 'invoice' : 'customer';
  var dashCols = dashPref('cols', '4') === '8' ? '8' : '4';
  var dashFlipped = {};

  // Bands from the top of the page down. min/max are days past due (negative = not due yet).
  // tone is the colour class (dt-c-a … dt-c-h) the band, its scale dot, its tiles and its age-bar segment use.
  var DASH_SCHEMES = {
    '8': [
      { key: 'a', label: '120+ days overdue', min: 120, max: Infinity, tone: 'a' },
      { key: 'b', label: '90–119 days overdue', min: 90, max: 119, tone: 'b' },
      { key: 'c', label: '60–89 days overdue', min: 60, max: 89, tone: 'c' },
      { key: 'd', label: '30–59 days overdue', min: 30, max: 59, tone: 'd' },
      { key: 'e', label: '1–29 days overdue', min: 1, max: 29, tone: 'e' },
      { key: 'f', label: 'Due in the next 7 days', min: -7, max: 0, tone: 'f' },
      { key: 'g', label: 'Due in 8–30 days', min: -30, max: -8, tone: 'g' },
      { key: 'h', label: 'Due later', min: -Infinity, max: -31, tone: 'h' }
    ],
    '4': [
      { key: 'r', label: '90+ days overdue', min: 90, max: Infinity, tone: 'b' },
      { key: 'm', label: '30–89 days overdue', min: 30, max: 89, tone: 'd' },
      { key: 'e', label: '1–29 days overdue', min: 1, max: 29, tone: 'e' },
      { key: 'n', label: 'Not due yet', min: -Infinity, max: 0, tone: 'f' }
    ]
  };
  function dashBands(){ return DASH_SCHEMES[dashCols]; }
  function dashClosed(){ try { return JSON.parse(dashPref('closed.' + dashCols, '{}')) || {}; } catch(e){ return {}; } }
  function dashSetClosed(c){ dashSetPref('closed.' + dashCols, JSON.stringify(c)); }

  function dashDays(due){ return due ? daysPastDue(due) : 0; }
  function dashShort(d){ return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); }
  // The two lines on the scale for a band: [first, second], e.g. ['6 Sep', '5 Nov'] or ['Before', '6 Sep'].
  function dashRange(b){
    var t = new Date(); t.setHours(0, 0, 0, 0);
    function at(n){ var d = new Date(t); d.setDate(d.getDate() - n); return dashShort(d); }
    if(b.max === Infinity) return ['Before', at(b.min - 1)];
    if(b.min === -Infinity) return b.max === 0 ? ['From', at(0)] : ['After', at(b.max + 1)];
    return [at(b.max), at(b.min)];
  }
  function dashBandOf(n){ var B = dashBands(); for(var i = 0; i < B.length; i++){ if(n >= B[i].min && n <= B[i].max) return B[i]; } return B[B.length - 1]; }
  function dashAge(n){ return n > 1 ? n + ' days overdue' : n === 1 ? '1 day overdue' : n === 0 ? 'Due today' : n === -1 ? 'Due tomorrow' : 'Due in ' + (-n) + ' days'; }

  // Every open invoice with its case, customer and days past due.
  function dashItems(){
    var out = [];
    cases.forEach(function(c){
      (c.invoices || []).forEach(function(i){
        var n = dashDays(i.due_date);
        out.push({ c: c, inv: i, days: n, band: dashBandOf(n).key, amt: Number(i.outstanding) || 0 });
      });
    });
    return out;
  }

  // Links on the back of a tile, shown as the sidebar's own symbols: [sidebar view, label].
  var DASH_LINKS = [['cases', 'Open case'], ['interest', 'Interest & Fees'], ['statements', 'Account statement'], ['letters', 'Letter of demand'], ['recovery', 'Debt Recovery']];
  var dashIcons = {};
  function dashIcon(view){
    if(!dashIcons[view]){ var b = document.querySelector('.nav-btn[data-view="' + view + '"] svg'); dashIcons[view] = b ? b.outerHTML : ''; }
    return dashIcons[view];
  }
  // Go to that customer in another part of the app.
  function dashGo(view, caseId){
    var c = cases.filter(function(x){ return x.id === caseId; })[0];
    if(!c) return;
    if(view === 'cases'){ openCase(caseId); return; }
    if(view === 'interest'){ showView('interest'); setActiveNav('interest'); showChargeTab('invoices'); return; }
    if(view === 'statements'){ showView('statements'); setActiveNav('statements'); setStmtTab('contacts'); focusAccount({ type: 'debtor', id: c.debtor.id }); return; }
    if(view === 'letters'){ selectLetterCase(caseId); showView('letters'); setActiveNav('letters'); return; }
    if(view === 'recovery'){ recState.caseId = caseId; showView('recovery'); setActiveNav('recovery'); }
  }

  var DASH_FLIP = '<span class="dt-flipic" aria-hidden="true">&#x21BB;</span>';
  var DASH_DOCS = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="7" y="3" width="13" height="16"/><path d="M4 7v14h12"/></svg>';

  // One small tile: the front (name and amount) is a button that flips it; the back has the detail and Open case.
  function dashCard(id, tone, front, back, caseId, label){
    var f = !!dashFlipped[id];
    return '<div class="dt-card dt-c-' + tone + (f ? ' flipped' : '') + '" data-dash-card="' + escapeHtml(id) + '"><div class="dt-inner">'
      + '<button type="button" class="dt-face dt-front" data-dash-flip="' + escapeHtml(id) + '" aria-label="' + escapeHtml(label + '. Show details') + '"' + (f ? ' tabindex="-1" aria-hidden="true"' : '') + '>' + front + '</button>'
      + '<div class="dt-face dt-back"' + (f ? '' : ' aria-hidden="true"') + '>'
      + '<button type="button" class="dt-back-main" data-dash-flip="' + escapeHtml(id) + '" aria-label="Turn back over"' + (f ? '' : ' tabindex="-1"') + '>' + back + '</button>'
      + '<span class="dt-links">' + DASH_LINKS.map(function(l){ return '<button type="button" class="dt-go" data-dash-go="' + l[0] + '" data-case="' + escapeHtml(caseId) + '" aria-label="' + escapeHtml(l[1]) + '" title="' + escapeHtml(l[1]) + '"' + (f ? '' : ' tabindex="-1"') + '>' + dashIcon(l[0]) + '</button>'; }).join('') + '</span></div>'
      + '</div></div>';
  }
  function dashTileInvoice(it){
    var i = it.inv, c = it.c, no = i.invoice_number || 'Invoice';
    var front = '<b class="dt-name">' + escapeHtml(no) + '</b><span class="dt-who">' + escapeHtml(c.debtor.name || '—') + '</span><span class="dt-amt">' + money(it.amt) + '</span><span class="dt-corner">' + DASH_FLIP + '</span>';
    var back = '<span class="dt-line"><b>' + escapeHtml(dashAge(it.days)) + '</b></span>'
      + '<span class="dt-line"><span>' + escapeHtml([i.due_date ? 'Due ' + dashShort(new Date(i.due_date + 'T00:00:00')) : 'No due date', i.description || ''].filter(Boolean).join(' · ')) + '</span></span>';
    return dashCard('i' + i.id, dashBandOf(it.days).tone, front, back, c.id, no + ', ' + money(it.amt) + ', ' + (c.debtor.name || ''));
  }
  // A customer's part of one band. Customers with more than one open invoice get a small age bar (all their debt
  // by band, this band in full colour, the rest faded) and an invoice count under the flip icon.
  function dashTileCustomer(g, bandKey, tone){
    var c = g.c, all = g.all, n = g.items.length;
    var bar = all.length > 1 ? '<span class="dt-bar" aria-hidden="true">' + dashBands().map(function(bd){
      var amt = all.filter(function(x){ return x.band === bd.key; }).reduce(function(s, x){ return s + x.amt; }, 0);
      return amt > 0.004 ? '<span class="dt-c-' + bd.tone + (bd.key === bandKey ? '' : ' dim') + '" style="flex:' + amt + '"></span>' : '';
    }).join('') + '</span>' : '';
    var front = '<b class="dt-name">' + escapeHtml(c.debtor.name || '—') + '</b><span class="dt-amt">' + money(g.amt) + '</span>' + bar
      + '<span class="dt-corner">' + DASH_FLIP + (n > 1 ? '<span class="dt-count" title="' + n + ' invoices">' + DASH_DOCS + n + '</span>' : '') + '</span>';
    var rows = n > 2 ? [g.items[0], null] : g.items;
    var back = rows.map(function(x){
      return x ? '<span class="dt-line"><span>' + escapeHtml(x.inv.invoice_number || 'Invoice') + '</span><b>' + money(x.amt) + '</b></span>'
        : '<span class="dt-line"><span>+' + (n - 1) + ' more</span></span>';
    }).join('');
    return dashCard('c' + c.id + bandKey, tone, front, back, c.id, (c.debtor.name || '') + ', ' + money(g.amt) + (n > 1 ? ', ' + n + ' invoices' : ''));
  }
  function dashRowInvoice(it){
    var i = it.inv, c = it.c;
    return '<button type="button" class="dt-row" data-dash-case="' + escapeHtml(c.id) + '"><b>' + escapeHtml(i.invoice_number || 'Invoice') + '</b><span>' + escapeHtml(c.debtor.name || '—') + '</span>'
      + '<span class="dt-age">' + escapeHtml(dashAge(it.days)) + '</span><span class="dt-amt">' + money(it.amt) + '</span></button>';
  }
  function dashRowCustomer(g){
    return '<button type="button" class="dt-row" data-dash-case="' + escapeHtml(g.c.id) + '"><b>' + escapeHtml(g.c.debtor.name || '—') + '</b><span>' + g.items.length + ' invoice' + (g.items.length === 1 ? '' : 's') + '</span>'
      + '<span class="dt-age">oldest ' + escapeHtml(dashAge(g.items[0].days)) + '</span><span class="dt-amt">' + money(g.amt) + '</span></button>';
  }

  var DASH_SUN = '<svg class="dt-sun" width="22" height="22" viewBox="0 0 24 24" role="img" aria-label="Today"><circle cx="12" cy="12" r="5" fill="#FFC72C" stroke="#C98A0B" stroke-width="1.4"/><g stroke="#C98A0B" stroke-width="1.8" stroke-linecap="round"><path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8"/></g></svg>';

  function dashHtml(){
    var items = dashItems(), byCust = dashMode === 'customer', closed = dashClosed(), B = dashBands();
    var allByCase = {};
    items.forEach(function(it){ (allByCase[it.c.id] = allByCase[it.c.id] || []).push(it); });
    var anyOpen = false, todayDone = false;
    var bands = B.map(function(b){
      var inBand = items.filter(function(it){ return it.band === b.key; }).sort(function(x, y){ return y.days - x.days || y.amt - x.amt; });
      var sum = inBand.reduce(function(s, it){ return s + it.amt; }, 0);
      var units, body;
      if(byCust){
        var groups = {}, order = [];
        inBand.forEach(function(it){ var g = groups[it.c.id]; if(!g){ g = groups[it.c.id] = { c: it.c, items: [], amt: 0, all: allByCase[it.c.id] }; order.push(g); } g.items.push(it); g.amt += it.amt; });
        order.sort(function(x, y){ return y.items[0].days - x.items[0].days || y.amt - x.amt; });
        units = order.length;
        body = units > DASH_COMPACT_AT ? '<div class="dt-rows">' + order.map(dashRowCustomer).join('') + '</div>'
          : '<div class="dt-grid">' + order.map(function(g){ return dashTileCustomer(g, b.key, b.tone); }).join('') + '</div>';
      } else {
        units = inBand.length;
        body = units > DASH_COMPACT_AT ? '<div class="dt-rows">' + inBand.map(dashRowInvoice).join('') + '</div>'
          : '<div class="dt-grid">' + inBand.map(dashTileInvoice).join('') + '</div>';
      }
      var open = units > 0 && !closed[b.key];
      if(open) anyOpen = true;
      var word = byCust ? (units === 1 ? 'customer' : 'customers') : (units === 1 ? 'invoice' : 'invoices');
      var r = dashRange(b);
      // The Today line sits above the first band that is not overdue.
      var today = '';
      if(!todayDone && b.max <= 0){ todayDone = true; today = '<div class="dt-today"><span class="dt-scale"><span class="dt-today-l">Today<br>' + escapeHtml(dashRange({ min: 0, max: 0 })[0]) + '</span>' + DASH_SUN + '</span><span class="dt-today-line"></span></div>'; }
      return today + '<div class="dt-band dt-c-' + b.tone + (units ? '' : ' empty') + (open ? ' open' : '') + '" data-band="' + b.key + '">'
        + '<div class="dt-scale"><span class="dt-range"><span class="dt-brk" aria-hidden="true"></span><span>' + escapeHtml(r[0]) + '<br>' + escapeHtml(r[1]) + '</span></span><span class="dt-dot" aria-hidden="true"></span></div>'
        + '<section class="dt-body" aria-label="' + escapeHtml(b.label) + '">'
        + '<button type="button" class="dt-head" data-dash-band="' + b.key + '" aria-expanded="' + open + '"' + (units ? '' : ' disabled') + '><span class="dt-tri" aria-hidden="true"></span>'
        + '<span class="dt-label">' + escapeHtml(b.label) + '</span><span class="dt-sum">' + (units ? units + ' ' + word + ' · ' + money(sum) : 'Nothing here') + '</span></button>'
        + (open ? body : '') + '</section></div>';
    }).join('');
    var od = items.filter(function(it){ return it.days > 0; }).reduce(function(s, it){ return s + it.amt; }, 0);
    var n30 = items.filter(function(it){ return it.days <= 0 && it.days >= -30; }).reduce(function(s, it){ return s + it.amt; }, 0);
    function sw(attr, a, la, b2, lb, cur, label){
      return '<div class="dt-switch" role="group" aria-label="' + label + '"><button type="button" data-' + attr + '="' + a + '" aria-pressed="' + (cur === a) + '">' + la + '</button>'
        + '<button type="button" data-' + attr + '="' + b2 + '" aria-pressed="' + (cur === b2) + '">' + lb + '</button></div>';
    }
    var legend = B.map(function(b){ return '<span class="dt-key"><span class="dt-sw dt-c-' + b.tone + '"></span>' + escapeHtml(b.label.replace(' overdue', '')) + '</span>'; }).join('');
    var figs = '<div class="dt-figs"><div><span class="dt-fl">Overdue</span><span class="dt-fv crit">' + money(od) + '</span></div>'
      + '<div><span class="dt-fl">Next 30 days</span><span class="dt-fv">' + money(n30) + '</span></div></div>';
    return '<div class="dt-top"><div class="dt-tools">' + sw('dash-mode', 'customer', 'By customer', 'invoice', 'By invoice', dashMode, 'Show')
      + sw('dash-cols', '4', '4 bands', '8', '8 bands', dashCols, 'Number of bands')
      + '<button type="button" class="dt-all" data-dash-all="' + (anyOpen ? 'fold' : 'open') + '" aria-label="' + (anyOpen ? 'Fold all bands' : 'Open all bands') + '" title="' + (anyOpen ? 'Fold all bands' : 'Open all bands') + '"><span class="dt-tri' + (anyOpen ? ' down' : '') + '" aria-hidden="true"></span></button></div>' + figs + '</div>'
      + '<div class="dt-legend">' + legend + '<span class="dt-hint">Click a tile to flip it</span></div>'
      + (items.length ? '<div class="dt">' + bands + '</div>' : '<p class="empty-note">No open invoices yet. Connect Xero or import invoices to see them here.</p>');
  }

  function dashTitle(){ return new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }

  function renderDashTimeline(){
    var box = document.getElementById('dashTimeline');
    if(box) box.innerHTML = dashHtml();
    var sec = document.querySelector('.view[data-view="dashboard"]');
    if(sec && !sec.hidden){ document.getElementById('pageTitle').textContent = dashTitle(); document.getElementById('pageSub').textContent = ''; }
  }

  (function(){
    var box = document.getElementById('dashTimeline');
    if(!box) return;
    box.addEventListener('click', function(e){
      var t;
      if((t = e.target.closest('[data-dash-mode]'))){ dashMode = t.getAttribute('data-dash-mode'); dashSetPref('mode', dashMode); dashFlipped = {}; renderDashTimeline(); return; }
      if((t = e.target.closest('[data-dash-cols]'))){ dashCols = t.getAttribute('data-dash-cols'); dashSetPref('cols', dashCols); dashFlipped = {}; renderDashTimeline(); return; }
      if((t = e.target.closest('[data-dash-all]'))){
        var cl = {};
        if(t.getAttribute('data-dash-all') === 'fold') dashBands().forEach(function(b){ cl[b.key] = true; });
        dashSetClosed(cl); renderDashTimeline(); return;
      }
      if((t = e.target.closest('[data-dash-band]'))){ var c2 = dashClosed(), k = t.getAttribute('data-dash-band'); c2[k] = !c2[k]; dashSetClosed(c2); renderDashTimeline(); return; }
      if((t = e.target.closest('[data-dash-go]'))){ dashGo(t.getAttribute('data-dash-go'), t.getAttribute('data-case')); return; }
      if((t = e.target.closest('[data-dash-case]'))){ openCase(t.getAttribute('data-dash-case')); return; }
      if((t = e.target.closest('[data-dash-flip]'))){
        var id = t.getAttribute('data-dash-flip'), card = t.closest('.dt-card');
        dashFlipped[id] = !dashFlipped[id];
        // Flip in place (no re-render) so the turn animates; keep keyboard focus on the visible face.
        var f = dashFlipped[id];
        card.classList.toggle('flipped', f);
        var front = card.querySelector('.dt-front'), back = card.querySelector('.dt-back');
        front.tabIndex = f ? -1 : 0; if(f) front.setAttribute('aria-hidden', 'true'); else front.removeAttribute('aria-hidden');
        if(f) back.removeAttribute('aria-hidden'); else back.setAttribute('aria-hidden', 'true');
        Array.prototype.forEach.call(back.querySelectorAll('button'), function(b){ b.tabIndex = f ? 0 : -1; });
        (f ? back.querySelector('.dt-back-main') : front).focus();
      }
    });
  })();
