/* DebtJet: dashboard.js
 * The dashboard timeline: open invoices placed on a date scale that runs down the page, oldest debts at the top,
 * then a "Today" line, then what falls due soon. Two views: By customer (a customer appears in every band they
 * have invoices in, showing just that part) and By invoice (one tile per invoice). A band with more than
 * DASH_COMPACT_AT items switches from tiles to compact rows, so clients with hundreds of invoices stay readable.
 * Loaded by index.html after cases.js; see js/README.md.
 */

  var DASH_COMPACT_AT = 20;
  var dashMode = (function(){ try { return localStorage.getItem('dj.dash.mode') === 'invoice' ? 'invoice' : 'customer'; } catch(e){ return 'customer'; } })();

  // Bands from the top of the page down. min/max are days past due (negative = not due yet).
  var DASH_BANDS = [
    { key: 'o90', label: '90+ days overdue', min: 90, max: Infinity, tone: 'crit' },
    { key: 'o60', label: '60–89 days overdue', min: 60, max: 89, tone: 'warn' },
    { key: 'o30', label: '30–59 days overdue', min: 30, max: 59, tone: 'warn' },
    { key: 'o1', label: '1–29 days overdue', min: 1, max: 29, tone: 'ink' },
    { key: 'f7', label: 'Due in the next 7 days', min: -7, max: 0, tone: 'faint', today: true },
    { key: 'f30', label: 'Due in 8–30 days', min: -30, max: -8, tone: 'faint' },
    { key: 'later', label: 'Due in more than 30 days', min: -Infinity, max: -31, tone: 'faint' }
  ];

  function dashDays(due){ return due ? daysPastDue(due) : 0; }
  function dashShort(d){ return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); }
  // The dates a band covers, worked out from today.
  function dashRange(b){
    var t = new Date(); t.setHours(0, 0, 0, 0);
    function at(n){ var d = new Date(t); d.setDate(d.getDate() - n); return d; }
    if(b.max === Infinity) return 'Before ' + dashShort(at(b.min - 1));
    if(b.min === -Infinity) return 'After ' + dashShort(at(b.max + 1));
    var from = at(b.max), to = at(b.min);
    return dashShort(from) + (b.min === b.max ? '' : ' – ' + dashShort(to));
  }
  function dashBandOf(n){ for(var i = 0; i < DASH_BANDS.length; i++){ if(n >= DASH_BANDS[i].min && n <= DASH_BANDS[i].max) return DASH_BANDS[i]; } return DASH_BANDS[DASH_BANDS.length - 1]; }
  function dashAge(n){ return n > 1 ? n + ' days overdue' : n === 1 ? '1 day overdue' : n === 0 ? 'Due today' : n === -1 ? 'Due tomorrow' : 'Due in ' + (-n) + ' days'; }
  function dashTone(n){ return n >= 90 ? 'crit' : n >= 30 ? 'warn' : n >= 1 ? 'ink' : 'faint'; }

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

  function dashTileInvoice(it){
    var i = it.inv, c = it.c, k = dashTone(it.days);
    return '<button type="button" class="dt-tile inv" data-dash-case="' + escapeHtml(c.id) + '">'
      + '<span class="dt-t1"><b>' + escapeHtml(i.invoice_number || 'Invoice') + '</b><span class="dt-amt">' + money(it.amt) + '</span></span>'
      + '<span class="dt-t2">' + escapeHtml(c.debtor.name || '—') + (c.debtor.state ? ' · ' + escapeHtml(c.debtor.state) : '') + '</span>'
      + '<span class="dt-age ' + k + '">' + escapeHtml(dashAge(it.days)) + (i.due_date ? ' · due ' + escapeHtml(dashShort(new Date(i.due_date + 'T00:00:00'))) : '') + '</span></button>';
  }
  // A customer's part of one band, with a bar of all their open invoices (this band's in full colour).
  function dashTileCustomer(g, bandKey){
    var c = g.c, all = g.all, total = all.reduce(function(s, x){ return s + x.amt; }, 0);
    // One segment per age band (oldest first); this band in full colour, the rest faded.
    var bar = DASH_BANDS.map(function(bd){
      var amt = all.filter(function(x){ return x.band === bd.key; }).reduce(function(s, x){ return s + x.amt; }, 0);
      return amt > 0.004 ? '<span class="' + bd.tone + (bd.key === bandKey ? '' : ' dim') + '" style="flex:' + amt + '" title="' + escapeHtml(bd.label + ': ' + money(amt)) + '"></span>' : '';
    }).join('');
    var n = g.items.length;
    return '<button type="button" class="dt-tile cust" data-dash-case="' + escapeHtml(c.id) + '">'
      + '<span class="dt-t1"><b>' + escapeHtml(c.debtor.name || '—') + '</b>' + (c.debtor.state ? '<span class="dt-st">' + escapeHtml(c.debtor.state) + '</span>' : '') + '</span>'
      + '<span class="dt-big">' + money(g.amt) + '</span>'
      + '<span class="dt-t2">' + n + ' invoice' + (n === 1 ? '' : 's') + ' here' + (all.length > n ? ' · ' + money(total) + ' owing in all' : '') + '</span>'
      + '<span class="dt-bar" aria-hidden="true">' + bar + '</span></button>';
  }
  function dashRowInvoice(it){
    var i = it.inv, c = it.c;
    return '<button type="button" class="dt-row" data-dash-case="' + escapeHtml(c.id) + '"><b>' + escapeHtml(i.invoice_number || 'Invoice') + '</b><span>' + escapeHtml(c.debtor.name || '—') + '</span>'
      + '<span class="dt-age ' + dashTone(it.days) + '">' + escapeHtml(dashAge(it.days)) + '</span><span class="dt-amt">' + money(it.amt) + '</span></button>';
  }
  function dashRowCustomer(g){
    return '<button type="button" class="dt-row" data-dash-case="' + escapeHtml(g.c.id) + '"><b>' + escapeHtml(g.c.debtor.name || '—') + '</b><span>' + g.items.length + ' invoice' + (g.items.length === 1 ? '' : 's') + '</span>'
      + '<span class="dt-age ' + dashTone(g.items[0].days) + '">oldest ' + escapeHtml(dashAge(g.items[0].days)) + '</span><span class="dt-amt">' + money(g.amt) + '</span></button>';
  }

  function dashHtml(){
    var items = dashItems(), byCust = dashMode === 'customer';
    var allByCase = {};
    items.forEach(function(it){ (allByCase[it.c.id] = allByCase[it.c.id] || []).push(it); });
    var html = DASH_BANDS.map(function(b){
      var inBand = items.filter(function(it){ return it.band === b.key; }).sort(function(a, b2){ return b2.days - a.days || b2.amt - a.amt; });
      var sum = inBand.reduce(function(s, it){ return s + it.amt; }, 0);
      var units, body;
      if(byCust){
        var groups = {}, order = [];
        inBand.forEach(function(it){ var g = groups[it.c.id]; if(!g){ g = groups[it.c.id] = { c: it.c, items: [], amt: 0, all: allByCase[it.c.id] }; order.push(g); } g.items.push(it); g.amt += it.amt; });
        order.sort(function(a, b2){ return b2.items[0].days - a.items[0].days || b2.amt - a.amt; });
        units = order.length;
        body = units > DASH_COMPACT_AT ? '<div class="dt-rows">' + order.map(dashRowCustomer).join('') + '</div>'
          : '<div class="dt-grid cust">' + order.map(function(g){ return dashTileCustomer(g, b.key); }).join('') + '</div>';
      } else {
        units = inBand.length;
        body = units > DASH_COMPACT_AT ? '<div class="dt-rows">' + inBand.map(dashRowInvoice).join('') + '</div>'
          : '<div class="dt-grid inv">' + inBand.map(dashTileInvoice).join('') + '</div>';
      }
      var word = byCust ? (units === 1 ? 'customer' : 'customers') : (units === 1 ? 'invoice' : 'invoices');
      var today = b.today ? '<div class="dt-today"><span class="dt-scale"><span class="dt-today-l">Today</span></span><span class="dt-today-line"></span></div>' : '';
      return today + '<div class="dt-band ' + b.tone + (units ? '' : ' empty') + '" data-band="' + b.key + '">'
        + '<div class="dt-scale"><span class="dt-range">' + escapeHtml(dashRange(b)) + '</span><span class="dt-dot" aria-hidden="true"></span></div>'
        + '<section class="dt-body" aria-label="' + escapeHtml(b.label) + '"><div class="dt-head"><span class="dt-label">' + escapeHtml(b.label) + '</span><span class="dt-sum">'
        + (units ? units + ' ' + word + ' · ' + money(sum) : 'Nothing here') + '</span></div>' + (units ? body : '') + '</section></div>';
    }).join('');
    return '<div class="dt-tools"><div class="dt-switch" role="group" aria-label="Show the timeline">'
      + '<button type="button" data-dash-mode="customer" aria-pressed="' + byCust + '">By customer</button>'
      + '<button type="button" data-dash-mode="invoice" aria-pressed="' + !byCust + '">By invoice</button></div>'
      + '<span class="dt-hint">' + (byCust ? 'A customer appears in each band they have invoices in, with just that part.' : 'Every open invoice, placed by its due date.') + '</span></div>'
      + (items.length ? '<div class="dt">' + html + '</div>' : '<p class="empty-note">No open invoices yet. Connect Xero or import invoices to see them here.</p>');
  }

  // Heading line under the date: what is overdue and what is coming.
  function dashSummary(){
    var items = dashItems(), od = items.filter(function(it){ return it.days > 0; }), soon = items.filter(function(it){ return it.days <= 0 && it.days >= -30; });
    var custs = {}; od.forEach(function(it){ custs[it.c.id] = 1; });
    var n = Object.keys(custs).length;
    return money(od.reduce(function(s, it){ return s + it.amt; }, 0)) + ' overdue · ' + n + ' customer' + (n === 1 ? '' : 's') + ' · ' + od.length + ' invoice' + (od.length === 1 ? '' : 's')
      + ' · ' + money(soon.reduce(function(s, it){ return s + it.amt; }, 0)) + ' falling due in the next 30 days';
  }
  function dashTitle(){ return new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }

  function renderDashTimeline(){
    var box = document.getElementById('dashTimeline');
    if(box) box.innerHTML = dashHtml();
    var sec = document.querySelector('.view[data-view="dashboard"]');
    if(sec && !sec.hidden){ document.getElementById('pageTitle').textContent = dashTitle(); document.getElementById('pageSub').textContent = dashSummary(); }
  }

  (function(){
    var box = document.getElementById('dashTimeline');
    if(!box) return;
    box.addEventListener('click', function(e){
      var m = e.target.closest('[data-dash-mode]');
      if(m){ dashMode = m.getAttribute('data-dash-mode'); try { localStorage.setItem('dj.dash.mode', dashMode); } catch(err){} renderDashTimeline(); return; }
      var t = e.target.closest('[data-dash-case]');
      if(t) openCase(t.getAttribute('data-dash-case'));
    });
  })();
